import {addressService} from './customer-addresses.mjs';
import { randomBytes, randomUUID } from 'node:crypto';
import { pipeline } from 'node:stream/promises';
import { reply, readJson, readBuffer, checkOrigin } from './http.mjs';
import { insertSubmission, listSubmissions } from './orders.mjs';
import { imageFormat } from './data.mjs';
import { customerAuth } from './customer-auth.mjs';
import { settingsService } from './commerce-settings.mjs';
import { createProviders, toRial } from './payment-providers.mjs';
const fail=(status,message)=>{throw Object.assign(new Error(message),{status});};
const uuid=id=>typeof id==='string'&&/^[a-f0-9-]{36}$/i.test(id);
const clean=(value,max=2000)=>typeof value==='string'?value.trim().slice(0,max):'';
const paymentFields='p.id,p.order_id,p.customer_id,p.method,p.status,p.amount_rial,p.reference,p.review_note,p.reviewed_by,p.reviewed_at,p.created_at,p.updated_at,p.receipt_key IS NOT NULL AS has_receipt';
export function createCommerce(storage,adminAuth,options={}) {
  const addresses=addressService(storage.pool);
  const {pool}=storage,origin=options.publicOrigin || process.env.PUBLIC_ORIGIN;
  const settings=settingsService(pool,options.encryptionKey || process.env.COMMERCE_ENCRYPTION_KEY);
  const providers=options.providers || createProviders();
  const customers=customerAuth(storage,settings,providers,{publicOrigin:origin,secureCookies:options.secureCookies??process.env.COOKIE_SECURE!=='false'});
  const event=async(db,id,actor,action,note='')=>db.query('INSERT INTO payment_events(payment_id,actor,event,note) VALUES($1,$2,$3,$4)',[id,actor,action,note]);
  async function transaction(work){const db=await pool.connect();try{await db.query('BEGIN');const result=await work(db);await db.query('COMMIT');return result;}catch(error){await db.query('ROLLBACK');throw error;}finally{db.release();}}
  async function createOrder(lead,customer) {
    const current=await settings.read();lead.mobile=customer.phone;lead.currency=current.config.catalogCurrency;
    if(lead.customLabelImageKey){
      const pattern=new RegExp('^label-images/'+customer.id+'/[a-f0-9-]{36}\\.(png|jpg|webp)$','i');
      if(!pattern.test(lead.customLabelImageKey))fail(400,'invalid_label_image');
      try{await storage.minio.statObject(storage.bucket,lead.customLabelImageKey);}catch{fail(400,'label_image_missing');}
    }
    return transaction(async db=>{
      if(lead.addressId){
        if(!uuid(lead.addressId))fail(400,'invalid_address');
        const address=(await db.query('SELECT * FROM customer_addresses WHERE id=$1 AND customer_id=$2 FOR SHARE',[lead.addressId,customer.id])).rows[0];
        if(!address)fail(404,'address_not_found');
        if(address.revision!==lead.addressRevision)fail(409,'address_changed');
        const city=address.city.trim().replace(/ي/g,'ی').replace(/ك/g,'ک');
        const method=['تهران','tehran'].includes(city.toLowerCase())?'courier':'post';
        lead.fullName=address.recipient_name;
        lead.delivery={method,payment:'on_delivery',fee:null,city:address.city};
        lead.shippingAddress=[address.recipient_name+' · '+address.phone,address.province+'، '+address.city+'، '+address.address_line,[address.building&&'پلاک '+address.building,address.unit&&'واحد '+address.unit].filter(Boolean).join('، '),'کد پستی: '+address.postal_code,method==='courier'?'ارسال با پیک · کرایه در مقصد':'ارسال با پست · کرایه در مقصد'].filter(Boolean).join('\n');
      }
      const created=await insertSubmission(db,lead);
      const existing=(await db.query('SELECT customer_id FROM orders WHERE id=$1 FOR UPDATE',[lead.id])).rows[0];
      if(!created&&existing?.customer_id!==customer.id)fail(409,'duplicate_reference');
      await db.query('UPDATE orders SET customer_id=$2 WHERE id=$1',[lead.id,customer.id]);
      await db.query("UPDATE customers SET full_name=CASE WHEN $2<>'' THEN $2 ELSE full_name END WHERE id=$1",[customer.id,lead.fullName||'']);
      const receipt=(await listSubmissions(db,[lead.id]))[0];return {created,receipt};
    });
  }
  const ownOrder=async(db,id,customer,lock=false)=>{
    const order=(await db.query('SELECT * FROM orders WHERE id=$1 AND customer_id=$2'+(lock?' FOR UPDATE':''),[id,customer.id])).rows[0];
    if(!order)fail(404,'order_not_found');return order;
  };
  const publicPayment=async id=>(await pool.query('SELECT '+paymentFields+' FROM payments p WHERE p.id=$1',[id])).rows[0];
  async function callback(req,res,url) {
    const method=url.pathname.split('/').pop(),id=url.searchParams.get('payment'),token=url.searchParams.get('token');
    if(!['zarinpal','digipay'].includes(method)||!uuid(id)||!token||!/^[a-f0-9]{64}$/.test(token))fail(400,'invalid_callback');
    const stored=(await pool.query('SELECT order_id FROM payments WHERE id=$1 AND method=$2 AND callback_token=$3',[id,method,token])).rows[0];
    if(!stored)fail(404,'payment_not_found');
    let data=Object.fromEntries(url.searchParams);
    if(req.method==='POST'){
      const raw=await readBuffer(req,16384),type=req.headers['content-type']||'';
      if(type.startsWith('application/json')){try{data=JSON.parse(raw.toString());}catch{fail(400,'invalid_callback');}}
      else if(type.startsWith('application/x-www-form-urlencoded')) {data=Object.fromEntries(new URLSearchParams(raw.toString()));if(data.data){try{data=JSON.parse(data.data);}catch{fail(400,'invalid_callback');}}}
      else fail(400,'invalid_callback');
    }
    const safeData=Object.fromEntries(['Authority','Status','providerId','amount','trackingCode','type','result'].filter(key=>data[key]!==undefined).map(key=>[key,String(data[key]).slice(0,200)]));
    await pool.query("UPDATE payments SET callback_data=$2 WHERE id=$1 AND status<>'paid'",[id,JSON.stringify(safeData)]);
    try {await transaction(async db=>{
      await db.query('SELECT id FROM orders WHERE id=$1 FOR UPDATE',[stored.order_id]);
      const payment=(await db.query('SELECT * FROM payments WHERE id=$1 FOR UPDATE',[id])).rows[0];
      if(payment.status==='paid')return;
      const snapshot=settings.box.decrypt(payment.provider_config);
      const verified=await providers.verify(method,snapshot,payment,data);
      if(!verified.paid){if(payment.status==='pending'){await db.query("UPDATE payments SET status='failed',updated_at=now() WHERE id=$1",[id]);await event(db,id,method,'failed');}return;}
      if((await db.query("SELECT id FROM payments WHERE order_id=$1 AND status='paid' AND id<>$2",[payment.order_id,id])).rowCount){await event(db,id,method,'duplicate_verified','Another payment already settled this order; reconciliation required.');return;}
      await db.query("UPDATE payments SET status='paid',reference=$2,gateway_type=$3,updated_at=now() WHERE id=$1",[id,verified.reference,verified.type||null]);
      await event(db,id,method,'verified',verified.reference);
    });} catch(error) {
      if(error.status!==502)throw error;
      await event(pool,id,method,'verification_pending','Provider temporarily unavailable; retry verification.');
    }
    res.writeHead(303,{Location:'/account?payment='+encodeURIComponent(id),'Cache-Control':'no-store'});res.end();
  }
  async function handler(req,res){
    const url=new URL(req.url,'http://localhost'),path=url.pathname;
    if(path.startsWith('/api/customer/otp/')||path==='/api/customer/session'||path==='/api/customer/logout'){await customers.handler(req,res);return true;}
    if(path==='/api/commerce/public'&&req.method==='GET'){reply(res,200,await settings.public());return true;}
    if(path.startsWith('/api/payments/callback/')){if(!['GET','POST'].includes(req.method))fail(405,'method_not_allowed');await callback(req,res,url);return true;}
    if(!path.startsWith('/api/customer/')&&!path.startsWith('/api/admin/commerce/')&&!path.startsWith('/api/payments/'))return false;
    const isAdmin=path.startsWith('/api/admin/');
    const admin=isAdmin?await adminAuth.authenticated(req):false;
    const customer=isAdmin?null:await customers.authenticated(req);
    if(isAdmin?!admin:!customer)fail(401,isAdmin?'unauthorized':'login_required');
    if(!['GET','HEAD'].includes(req.method)){
      if(!checkOrigin(req,origin))fail(403,'forbidden');
      if(!path.endsWith('/receipt')&&path!=='/api/customer/label-image'&&!req.headers['content-type']?.startsWith('application/json'))fail(403,'forbidden');
      if(!await storage.attempt('commerce:'+path+':'+(customer?.id||req.headers['x-real-ip']||req.socket.remoteAddress),60,900))fail(429,'too_many_attempts');
    }
    if(path==='/api/admin/commerce/settings'){
      if(req.method==='GET')reply(res,200,await settings.admin());else if(req.method==='PUT')reply(res,200,await settings.save(await readJson(req,32768)));else fail(405,'method_not_allowed');return true;
    }
    if(path==='/api/admin/commerce/customers'&&req.method==='GET'){
      const search=clean(url.searchParams.get('q'),100);
      reply(res,200,(await pool.query(`SELECT c.id,c.phone,c.full_name,c.created_at,c.last_login_at,count(DISTINCT o.id)::int AS order_count,coalesce((SELECT sum(p.amount_rial) FROM payments p WHERE p.customer_id=c.id AND p.status='paid'),0) AS paid_rial FROM customers c LEFT JOIN orders o ON o.customer_id=c.id WHERE c.phone ILIKE $1 OR c.full_name ILIKE $1 GROUP BY c.id ORDER BY c.created_at DESC LIMIT 500`,['%'+search+'%'])).rows);return true;
    }
    if(path==='/api/admin/commerce/summary'&&req.method==='GET'){
      const counts=(await pool.query(`SELECT (SELECT count(*)::int FROM customers) AS customers,(SELECT count(*)::int FROM orders) AS orders,(SELECT count(*)::int FROM payments WHERE status='review') AS reviews,(SELECT coalesce(sum(amount_rial),0) FROM payments WHERE status='paid') AS paid_rial`)).rows[0];reply(res,200,counts);return true;
    }
    if(path==='/api/admin/commerce/payments'&&req.method==='GET'){
      const status=url.searchParams.get('status')||'';
      reply(res,200,(await pool.query('SELECT '+paymentFields+',c.phone,c.full_name FROM payments p JOIN customers c ON c.id=p.customer_id WHERE ($1=\'\' OR p.status=$1) ORDER BY p.created_at DESC LIMIT 500',[status])).rows);return true;
    }
    if(path==='/api/admin/commerce/orders'&&req.method==='GET'){
      reply(res,200,(await pool.query(`SELECT o.id,o.customer_name,o.customer_phone,o.variant_interest,o.total_amount,o.currency,o.fulfillment_status,o.tracking_number,o.created_at,o.customization->>'label' AS custom_label,o.customization->>'labelImageKey' AS custom_label_image_key,CASE WHEN EXISTS(SELECT 1 FROM payments p WHERE p.order_id=o.id AND p.status='paid') THEN 'paid' WHEN EXISTS(SELECT 1 FROM payments p WHERE p.order_id=o.id AND p.status='review') THEN 'review' ELSE 'unpaid' END AS payment_status FROM orders o ORDER BY o.created_at DESC LIMIT 500`)).rows);return true;
    }
    if(path==='/api/customer/label-image'&&req.method==='POST'){
      const bytes=await readBuffer(req,5*1024*1024),format=imageFormat(bytes,req.headers['content-type']);
      if(format.type==='image/gif')fail(400,'invalid_label_image');
      const key='label-images/'+customer.id+'/'+randomUUID()+'.'+format.extension;
      await storage.minio.putObject(storage.bucket,key,bytes,bytes.length,{'Content-Type':format.type,'Cache-Control':'private, no-store'});
      reply(res,201,{key});return true;
    }
    const labelImageRoute=/^\/api\/admin\/commerce\/orders\/([^/]+)\/label-image$/.exec(path);
    if(labelImageRoute&&req.method==='GET'){
      const id=decodeURIComponent(labelImageRoute[1]);
      const row=(await pool.query("SELECT customization->>'labelImageKey' AS key FROM orders WHERE id=$1",[id])).rows[0];
      if(!row?.key)fail(404,'label_image_not_found');
      const stat=await storage.minio.statObject(storage.bucket,row.key),stream=await storage.minio.getObject(storage.bucket,row.key);
      res.writeHead(200,{'Content-Type':stat.metaData['content-type']||'application/octet-stream','Content-Length':stat.size,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Disposition':'inline'});await pipeline(stream,res);return true;
    }
    if(path==='/api/customer/orders'&&req.method==='GET'){
      const rows=(await pool.query('SELECT id,fulfillment_status,tracking_number FROM orders WHERE customer_id=$1 ORDER BY created_at DESC LIMIT 500',[customer.id])).rows;
      const orders=await listSubmissions(pool,rows.map(r=>r.id));const payments=(await pool.query('SELECT '+paymentFields+' FROM payments p WHERE p.customer_id=$1 ORDER BY created_at DESC',[customer.id])).rows;
      reply(res,200,orders.map(o=>({...o,...rows.find(r=>r.id===o.id),payments:payments.filter(p=>p.order_id===o.id)})));return true;
    }
    const addressRoute=/^\/api\/customer\/addresses(?:\/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}))?$/.exec(path);
    if(addressRoute){
      const id=addressRoute[1];
      if(req.method==='GET'&&!id)reply(res,200,await addresses.list(customer.id));
      else if(req.method==='POST'&&!id)reply(res,201,await addresses.save(customer.id,await readJson(req,8192)));
      else if(req.method==='PUT'&&id)reply(res,200,await addresses.save(customer.id,await readJson(req,8192),id));
      else if(req.method==='DELETE'&&id)reply(res,200,await addresses.remove(customer.id,id,(await readJson(req,1024)).revision));
      else fail(405,'method_not_allowed');
      return true;
    }
    const orderDetail=/^\/api\/customer\/orders\/([^/]+)$/.exec(path);
    if(orderDetail&&req.method==='GET'){
      const row=await ownOrder(pool,decodeURIComponent(orderDetail[1]),customer);
      const order=(await listSubmissions(pool,[row.id]))[0];
      const payments=(await pool.query('SELECT '+paymentFields+' FROM payments p WHERE p.order_id=$1 AND p.customer_id=$2 ORDER BY p.created_at DESC',[row.id,customer.id])).rows;
      reply(res,200,{...order,fulfillment_status:row.fulfillment_status,tracking_number:row.tracking_number,payments});return true;
    }
    const recheck=/^\/api\/(?:admin\/commerce|customer)\/payments\/([a-f0-9-]{36})\/recheck$/.exec(path);
    if(recheck&&req.method==='POST'){
      const payment=(await pool.query('SELECT * FROM payments WHERE id=$1',[recheck[1]])).rows[0];
      if(!payment||(!isAdmin&&payment.customer_id!==customer.id))fail(404,'payment_not_found');
      if(payment.method==='card'||payment.status==='paid') {reply(res,200,await publicPayment(payment.id));return true;}
      const data=payment.method==='zarinpal'?{Authority:payment.authority,Status:'OK'}:payment.callback_data;
      if(!data)fail(409,'awaiting_callback');
      const query=new URLSearchParams({...data,payment:payment.id,token:payment.callback_token});
      // Use the same verification path, returning JSON rather than a browser redirect.
      const fakeResponse={writeHead(){},end(){}};
      await callback({method:'GET'},fakeResponse,new URL('http://localhost/api/payments/callback/'+payment.method+'?'+query));
      reply(res,200,await publicPayment(payment.id));return true;
    }
    const audit=/^\/api\/admin\/commerce\/payments\/([a-f0-9-]{36})\/events$/.exec(path);
    if(audit&&req.method==='GET'){reply(res,200,(await pool.query('SELECT actor,event,note,created_at FROM payment_events WHERE payment_id=$1 ORDER BY id',[audit[1]])).rows);return true;}
    const receiptRoute=/^\/api\/(?:admin\/commerce|customer)\/payments\/([a-f0-9-]{36})\/receipt$/.exec(path);
    if(receiptRoute){
      const id=receiptRoute[1],payment=(await pool.query('SELECT * FROM payments WHERE id=$1',[id])).rows[0];if(!payment||(!isAdmin&&payment.customer_id!==customer.id))fail(404,'payment_not_found');
      if(req.method==='GET'){
        if(!payment.receipt_key)fail(404,'receipt_not_found');const stat=await storage.minio.statObject(storage.bucket,payment.receipt_key),stream=await storage.minio.getObject(storage.bucket,payment.receipt_key);
        res.writeHead(200,{'Content-Type':stat.metaData['content-type'],'Content-Length':stat.size,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Disposition':'inline'});await pipeline(stream,res);return true;
      }
      if(req.method!=='POST'||isAdmin)fail(405,'method_not_allowed');
      const bytes=await readBuffer(req,5*1024*1024),format=imageFormat(bytes,req.headers['content-type']);
      if(format.type==='image/gif')fail(400,'invalid_receipt');
      const key='receipts/'+randomUUID()+'.'+format.extension;
      await storage.minio.putObject(storage.bucket,key,bytes,bytes.length,{'Content-Type':format.type,'Cache-Control':'private, no-store'});
      try{await transaction(async db=>{
        await ownOrder(db,payment.order_id,customer,true);
        const row=(await db.query('SELECT * FROM payments WHERE id=$1 FOR UPDATE',[id])).rows[0];
        if(row.method!=='card'||row.status!=='pending')fail(409,'payment_not_pending');
        if((await db.query("SELECT id FROM payments WHERE order_id=$1 AND status='paid'",[row.order_id])).rowCount)fail(409,'already_paid');
        await db.query("UPDATE payments SET receipt_key=$2,status='review',updated_at=now() WHERE id=$1",[id,key]);await event(db,id,customer.id,'receipt_uploaded');
      });}catch(error){await storage.minio.removeObject(storage.bucket,key);throw error;}
      reply(res,200,await publicPayment(id));return true;
    }
    const review=/^\/api\/admin\/commerce\/payments\/([a-f0-9-]{36})\/review$/.exec(path);
    if(review&&req.method==='POST'){
      const body=await readJson(req,4096);if(!['approve','reject'].includes(body.decision)|| (body.decision==='reject'&&!clean(body.note)))fail(400,'invalid_review');
      const stored=(await pool.query('SELECT order_id FROM payments WHERE id=$1',[review[1]])).rows[0];if(!stored)fail(404,'payment_not_found');
      await transaction(async db=>{
        await db.query('SELECT id FROM orders WHERE id=$1 FOR UPDATE',[stored.order_id]);const payment=(await db.query('SELECT * FROM payments WHERE id=$1 FOR UPDATE',[review[1]])).rows[0];
        if(payment.method!=='card'||payment.status!=='review'||!payment.receipt_key)fail(409,'payment_not_reviewable');
        if((await db.query("SELECT id FROM payments WHERE order_id=$1 AND status='paid'",[payment.order_id])).rowCount)fail(409,'already_paid');
        const username=(await storage.getAdmin()).username;
        await db.query("UPDATE payments SET status=$2,review_note=$3,reviewed_by=$4,reviewed_at=now(),updated_at=now() WHERE id=$1",[payment.id,body.decision==='approve'?'paid':'rejected',clean(body.note),username]);
        await event(db,payment.id,'admin:'+username,body.decision,clean(body.note));
      });reply(res,200,await publicPayment(review[1]));return true;
    }
    const fulfillment=/^\/api\/admin\/commerce\/orders\/([^/]+)\/status$/.exec(path);
    if(fulfillment&&req.method==='PUT'){
      const body=await readJson(req,4096),id=decodeURIComponent(fulfillment[1]);if(!['new','preparing','shipped','delivered','cancelled'].includes(body.status))fail(400,'invalid_status');
      await transaction(async db=>{
        const order=(await db.query('SELECT * FROM orders WHERE id=$1 FOR UPDATE',[id])).rows[0];if(!order)fail(404,'order_not_found');
        const paid=(await db.query("SELECT * FROM payments WHERE order_id=$1 AND status='paid'",[id])).rows[0];
        if(['preparing','shipped','delivered'].includes(body.status)&&!paid)fail(409,'payment_required');
        if(body.status==='cancelled'&&paid)fail(409,'paid_order_requires_refund');
        if(body.status==='delivered'&&order.fulfillment_status!=='delivered'&&paid?.method==='digipay'){
          await providers.deliver(settings.box.decrypt(paid.provider_config),paid,order);
        }
        await db.query('UPDATE orders SET fulfillment_status=$2,tracking_number=$3,updated_at=now() WHERE id=$1',[id,body.status,clean(body.trackingNumber,200)]);
        await db.query('INSERT INTO order_events(order_id,actor,status,tracking_number) VALUES($1,$2,$3,$4)',[id,'admin:'+(await storage.getAdmin()).username,body.status,clean(body.trackingNumber,200)]);
      });reply(res,200,{ok:true});return true;
    }
    if(path==='/api/payments/start'&&req.method==='POST'){
      const body=await readJson(req,4096),current=await settings.read();
      if(!['card','zarinpal','digipay'].includes(body.method)||!settings.availability(current)[body.method])fail(400,'payment_method_unavailable');
      const result=await transaction(async db=>{
        const order=await ownOrder(db,clean(body.orderId,150),customer,true);
        if(order.fulfillment_status==='cancelled')fail(409,'order_cancelled');
        const existing=(await db.query("SELECT * FROM payments WHERE order_id=$1 AND status IN ('paid','pending','review') ORDER BY created_at DESC",[order.id])).rows;
        if(existing.some(p=>p.status==='paid'))fail(409,'already_paid');
        if(existing.length){const p=existing[0];if(p.method!==body.method)fail(409,'payment_in_progress');return {id:p.id,status:p.status,url:p.checkout_url};}
        const id=randomUUID(),callbackToken=randomBytes(32).toString('hex'),amount=toRial(order.total_amount,order.currency);
        const payment=(await db.query("INSERT INTO payments(id,order_id,customer_id,method,status,amount_rial,callback_token,provider_config) VALUES($1,$2,$3,$4,'pending',$5,$6,$7) RETURNING *",[id,order.id,customer.id,body.method,amount,callbackToken,settings.box.encrypt(current)])).rows[0];
        let checkout;
        if(body.method!=='card'){
          checkout=await providers.start(body.method,current,payment,order,origin+'/api/payments/callback/'+body.method+'?payment='+id+'&token='+callbackToken);
          await db.query('UPDATE payments SET authority=$2,checkout_url=$3 WHERE id=$1',[id,checkout.authority,checkout.url]);
        }
        await event(db,id,customer.id,'created');return {id,status:'pending',url:checkout?.url};
      });reply(res,200,result);return true;
    }
    fail(404,'not_found');
  }
  return {handler,customers,settings,createOrder};
}
