// Run against the VPS connections in a random temporary PostgreSQL schema and Redis namespace.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import pg from 'pg';
import { connectStorage } from '../storage.mjs';
import { createAuth, hashPassword } from '../auth.mjs';
import { createCommerce } from '../commerce.mjs';
import { createDataHandler } from '../data.mjs';
import { reply } from '../http.mjs';
import { prepareLead } from '../data.mjs';
import { writeSubmission } from '../orders.mjs';
import { migrate } from '../migrate.mjs';

const credentials={username:'integration-admin',password:'integration password 123!'};
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aXioAAAAASUVORK5CYII=','base64');
async function fixture(t, legacyRecords=[], commerceOptions) {
  const schema='test_'+randomBytes(10).toString('hex');
  const prefix='jaarmo:test:'+randomBytes(10).toString('hex')+':';
  const owner=new pg.Pool({connectionString:process.env.DATABASE_URL});
  await owner.query('CREATE SCHEMA '+schema);
  if(legacyRecords.length) {
    await owner.query(`CREATE TABLE ${schema}.jaarmo_leads(id TEXT PRIMARY KEY,data JSONB NOT NULL,created_at TIMESTAMPTZ NOT NULL)`);
    for(const record of legacyRecords) await owner.query(`INSERT INTO ${schema}.jaarmo_leads VALUES($1,$2,$3)`,[record.id,JSON.stringify(record),record.createdAt]);
  }
  const directory=mkdtempSync(join(tmpdir(),'jaarmo-migration-'));
  const legacyPath=join(directory,'auth.sqlite');
  const legacy=new DatabaseSync(legacyPath);
  legacy.exec('PRAGMA journal_mode=WAL; CREATE TABLE admin(id INTEGER PRIMARY KEY,username TEXT,password_hash TEXT)');
  const originalHash=await hashPassword(credentials.password);
  legacy.prepare('INSERT INTO admin VALUES(1,?,?)').run(credentials.username,originalHash);legacy.close();
  const url=new URL(process.env.DATABASE_URL);url.searchParams.set('options','-c search_path='+schema);
  const env={...process.env,DATABASE_URL:url.toString(),REDIS_PREFIX:prefix,LEGACY_AUTH_DB:legacyPath};
  let storage, server, base, commerce;
  const objects=new Set();
  const start=async()=>{
    storage=await connectStorage(env);
    const put=storage.minio.putObject.bind(storage.minio);
    storage.minio.putObject=async (...args)=>{objects.add(args[1]);return put(...args);};
    const auth=await createAuth({storage,username:'wrong-bootstrap',password:'wrong-bootstrap-password',secureCookies:false,publicOrigin:'https://jaarmo.test'});
    commerce=commerceOptions?createCommerce(storage,auth,{publicOrigin:'https://jaarmo.test',secureCookies:false,encryptionKey:'ab'.repeat(32),...commerceOptions}):undefined;
    const data=createDataHandler(storage,auth,'https://jaarmo.test',commerce);
    server=createServer((req,res)=>Promise.resolve().then(async()=>{if(commerce && await commerce.handler(req,res))return;await (req.url.startsWith('/api/auth/')?auth.handler(req,res):data(req,res));}).catch(error=>reply(res,error.status||503,{error:error.message})));
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));base=`http://127.0.0.1:${server.address().port}`;
  };
  const stop=async()=>{await new Promise(resolve=>server.close(resolve));await storage.close();};
  await start();
  t.after(async()=>{
    await new Promise(resolve=>server.close(resolve));
    for(const key of objects) await storage.minio.removeObject(storage.bucket,key);
    for await(const keys of storage.redis.scanIterator({MATCH:prefix+'*',COUNT:100})) if(keys.length) await storage.redis.del(keys);
    await storage.close();await owner.query('DROP SCHEMA '+schema+' CASCADE');await owner.end();rmSync(directory,{recursive:true,force:true});
  });
  const request=(path,method='GET',body,cookie)=>fetch(base+path,{method,headers:{Origin:'https://jaarmo.test',...(body===undefined?{}:{'Content-Type':'application/json'}),...(cookie?{Cookie:cookie}:{})},body:body===undefined?undefined:JSON.stringify(body)});
  const login=async(creds=credentials)=>{const response=await request('/api/auth/login','POST',creds);assert.equal(response.status,200);return response.headers.get('set-cookie').split(';')[0];};
  return {request,login,get commerce(){return commerce;},get storage(){return storage;},originalHash,get base(){return base;},restart:async()=>{await stop();await start();}};
}

test('PostgreSQL migration, shared writes, conflicts, Redis sessions and restart persistence',async t=>{
  const f=await fixture(t);
  assert.equal((await f.storage.getAdmin()).password_hash,f.originalHash);
  assert.equal((await f.request('/api/leads')).status,401);
  assert.equal((await f.request('/api/state/products','PUT',{value:[],revision:0})).status,401);
  const cookie=await f.login();
  assert.equal((await f.request('/api/state/products','PUT',{value:[{id:'saved',name:'Shared product',price:50}],revision:0},cookie)).status,200);
  assert.equal((await f.request('/api/state/products','PUT',{value:[],revision:0},cookie)).status,409);
  assert.equal((await (await f.request('/api/state')).json()).products.value[0].name,'Shared product');
  const lead={id:'JM-'+randomUUID(),mobile:'09121234567',fullName:'Private customer',inquiryType:'vip_reserve'};
  assert.equal((await f.request('/api/leads','POST',lead)).status,201);
  assert.equal((await f.request('/api/leads','POST',lead)).status,200);
  const records=await (await f.request('/api/leads','GET',undefined,cookie)).json();assert.equal(records.length,1);
  assert.ok(!(await (await f.request('/api/state')).text()).includes('Private customer'));
  await f.restart();
  assert.equal((await f.request('/api/auth/session','GET',undefined,cookie)).status,200);
  assert.equal((await (await f.request('/api/state')).json()).products.value.length,1);
  const rotated={username:'changed',password:'changed password 456!',currentPassword:credentials.password};
  assert.equal((await f.request('/api/auth/credentials','POST',rotated,cookie)).status,200);
  assert.equal((await f.request('/api/auth/session','GET',undefined,cookie)).status,401);
  await f.restart();
  const newCookie=await f.login(rotated);
  assert.equal((await f.request('/api/leads/'+lead.id,'DELETE',{},newCookie)).status,200);
  assert.equal((await (await f.request('/api/leads','GET',undefined,newCookie)).json()).length,0);
});

test('MinIO uploads, private bucket image delivery, legacy import and idempotency',async t=>{
  const f=await fixture(t);const cookie=await f.login();
  const upload=(body,type='image/png',session=cookie)=>fetch(f.base+'/api/uploads',{method:'POST',headers:{Origin:'https://jaarmo.test','Content-Type':type,...(session?{Cookie:session}:{})},body});
  assert.equal((await upload(png,'image/png','')).status,401);
  assert.equal((await upload(Buffer.from('<svg></svg>'),'image/svg+xml')).status,400);
  const uploaded=await upload(png);assert.equal(uploaded.status,201);const image=await uploaded.json();
  const fetched=await f.request(image.url);assert.equal(fetched.status,200);assert.equal(fetched.headers.get('content-type'),'image/png');
  assert.deepEqual(Buffer.from(await fetched.arrayBuffer()),png);
  const imported={id:randomUUID(),documents:{products:[{id:'legacy-product',name:'Preserved',imageUrl:'data:image/png;base64,'+png.toString('base64')}],resources:{en:{'product.name':'Imported name'}}},leads:[{id:'old-receipt',mobile:'123',totalPrice:123,fullName:'Legacy customer'}]};
  assert.equal((await f.request('/api/import','POST',imported,cookie)).status,200);
  assert.equal((await f.request('/api/import','POST',imported,cookie)).status,200);
  const state=await (await f.request('/api/state')).json();assert.equal(state.products.value.length,1);assert.match(state.products.value[0].imageUrl,/^\/api\/images\//);
  assert.equal((await (await f.request('/api/leads','GET',undefined,cookie)).json()).length,1);
  assert.equal((await f.request(state.products.value[0].imageUrl)).status,200);
});

test('order prices come from PostgreSQL catalog, not submitted totals',async t=>{
  const f=await fixture(t);const cookie=await f.login();
  const save=async(key,value)=>assert.equal((await f.request('/api/state/'+key,'PUT',{value,revision:0},cookie)).status,200);
  await save('nuts',[{id:'almond',name:'Almond',pricePerGram:20,bulkDensity:0.5}]);
  await save('jars',[{id:'jar',name:'Jar',basePrice:100,capacityGrams:200,usableVolumeMl:400}]);
  const input={id:'JM-'+randomUUID(),mobile:'09123456789',orderType:'custom_jar',jarId:'jar',totalPrice:1,ingredientsBreakdown:[{id:'almond',grams:100,price:1}]};
  const result=await f.request('/api/leads','POST',input);assert.equal(result.status,201);assert.equal((await result.json()).totalPrice,2100);
  assert.equal((await f.request('/api/leads','POST',{...input,id:'JM-'+randomUUID(),ingredientsBreakdown:[{id:'unknown',grams:100}]})).status,400);
  assert.equal((await f.request('/api/leads','POST',{...input,id:'JM-'+randomUUID(),ingredientsBreakdown:[{id:'almond',grams:1000}]})).status,400);
});

test('typed orders and inquiries, exact decimal snapshots, idempotent retries and cascades',async t=>{
  const f=await fixture(t);const cookie=await f.login();
  const save=async(key,value)=>assert.equal((await f.request('/api/state/'+key,'PUT',{value,revision:0},cookie)).status,200);
  await save('nuts',[{id:'decimal-nut',name:'Original ingredient',pricePerGram:0.1,bulkDensity:0.5}]);
  await save('jars',[{id:'decimal-jar',name:'Original jar',basePrice:0.2,capacityGrams:200,usableVolumeMl:400}]);
  const input={id:'JM-'+randomUUID(),mobile:'09123456789',fullName:'Customer',shippingAddress:'Address',orderType:'custom_jar',jarId:'decimal-jar',ingredientsBreakdown:[{id:'decimal-nut',grams:3}]};
  const results=await Promise.all([f.request('/api/orders','POST',input),f.request('/api/orders','POST',input)]);
  assert.deepEqual(results.map(result=>result.status).sort(),[200,201]);
  const receipt=await results[0].json();assert.equal(receipt.totalPrice,0.5);assert.equal(receipt.totalAmount,'0.5000');
  const row=(await f.storage.pool.query('SELECT customer_name,customer_phone,shipping_address,currency,total_amount,total_grams FROM orders WHERE id=$1',[input.id])).rows[0];
  assert.equal(row.total_amount,'0.5000');assert.equal(row.currency,'IRR');assert.equal(row.customer_phone,input.mobile);
  const item=(await f.storage.pool.query('SELECT * FROM order_items WHERE order_id=$1',[input.id])).rows[0];
  assert.equal(item.quantity,1);assert.equal(item.packaging_amount,'0.2000');assert.equal(item.ingredients_amount,'0.3000');assert.equal(item.unit_price,'0.5000');
  const ingredient=(await f.storage.pool.query('SELECT * FROM order_item_ingredients WHERE order_item_id=$1',[item.id])).rows[0];
  assert.equal(ingredient.grams,'3.000000');assert.equal(ingredient.unit_price_per_gram,'0.100000');assert.equal(ingredient.line_amount,'0.3000');
  assert.equal((await f.request('/api/inquiries','POST',{id:input.id,mobile:input.mobile})).status,409);
  const inquiry={id:'JM-'+randomUUID(),mobile:'09129876543',fullName:'Inquiry customer'};
  assert.equal((await f.request('/api/inquiries','POST',inquiry)).status,201);
  assert.equal((await (await f.request('/api/orders','GET',undefined,cookie)).json()).length,1);
  assert.equal((await (await f.request('/api/inquiries','GET',undefined,cookie)).json()).length,1);
  assert.equal((await f.request('/api/orders')).status,401);
  assert.equal((await f.request('/api/inquiries')).status,401);
  // Later catalog edits must not rewrite a submitted order's snapshots.
  assert.equal((await f.request('/api/state/nuts','PUT',{value:[],revision:1},cookie)).status,200);
  const frozen=await (await f.request('/api/orders','GET',undefined,cookie)).json();
  assert.equal(frozen[0].ingredientsBreakdown[0].name,'Original ingredient');assert.equal(frozen[0].totalAmount,'0.5000');
  await f.restart();
  assert.equal((await (await f.request('/api/orders','GET',undefined,cookie)).json())[0].totalAmount,'0.5000');
  assert.equal((await f.request('/api/orders/'+input.id,'DELETE',{},cookie)).status,200);
  assert.equal((await f.storage.pool.query('SELECT id FROM order_items WHERE order_id=$1',[input.id])).rowCount,0);
  assert.equal((await f.storage.pool.query('SELECT id FROM order_item_ingredients WHERE order_item_id=$1',[item.id])).rowCount,0);
  assert.equal((await f.storage.pool.query('SELECT id FROM inquiries WHERE id=$1',[inquiry.id])).rowCount,1);
});

test('failed order writes roll back all rows and database constraints reject inconsistent totals',async t=>{
  const f=await fixture(t);
  const snapshot={jars:{value:[{id:'jar',name:'Jar',basePrice:1,usableVolumeMl:400}]},nuts:{value:[{id:'a',name:'A',pricePerGram:0.1},{id:'b',name:'B',pricePerGram:0.2}]}};
  const lead=prepareLead({id:'JM-'+randomUUID(),mobile:'09123456789',orderType:'custom_jar',jarId:'jar',ingredientsBreakdown:[{id:'a',grams:3},{id:'b',grams:2}]},snapshot);
  const broken=structuredClone(lead);broken.id='JM-'+randomUUID();broken.ingredientsBreakdown[1].price='999.0000';
  await assert.rejects(writeSubmission(f.storage.pool,broken),/invalid_order/);
  for(const table of ['submission_references','orders']) assert.equal((await f.storage.pool.query(`SELECT id FROM ${table} WHERE id=$1`,[broken.id])).rowCount,0);
  assert.equal((await f.storage.pool.query('SELECT id FROM order_items')).rowCount,0);
  assert.equal((await f.storage.pool.query('SELECT id FROM order_item_ingredients')).rowCount,0);
  await writeSubmission(f.storage.pool,lead);
  const client=await f.storage.pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('DELETE FROM order_item_ingredients WHERE id=(SELECT min(id) FROM order_item_ingredients)');
    await assert.rejects(client.query('COMMIT'),error=>error.code==='23514');
    await client.query('ROLLBACK');
  } finally {client.release();}
  assert.equal((await f.storage.pool.query('SELECT id FROM order_item_ingredients')).rowCount,2);
  await assert.rejects(f.storage.pool.query("INSERT INTO order_item_ingredients(order_item_id,position,name_snapshot) VALUES(9223372036854775807,1,'orphan')"),error=>error.code==='23503');
  await assert.rejects(f.storage.pool.query("UPDATE orders SET total_amount=-1 WHERE id=$1",[lead.id]),error=>error.code==='23514');
  assert.equal((await f.storage.pool.query('SELECT total_amount FROM orders WHERE id=$1',[lead.id])).rows[0].total_amount,'1.7000');
});

test('legacy records migrate once with IDs, timestamps and historical snapshots preserved',async t=>{
  const createdAt='2025-06-01T10:30:00.000Z';
  const order={id:'legacy-order',mobile:'123',fullName:'Original customer',status:'reserved',createdAt,orderType:'custom_jar',currency:'IRR',totalPrice:100.25,totalGrams:25.5,jarId:'deleted-jar',jarName:'Original packaging',jarSize:'50g',customLabel:'Keep this',ingredientsBreakdown:[{id:'deleted-nut',name:'Original ingredient',persianName:'بادام',grams:25.5,price:60.25}]};
  const inquiry={id:'legacy-inquiry',mobile:'456',fullName:'Inquiry',status:'contacted',createdAt,notes:'Historical note'};
  const f=await fixture(t,[order,inquiry]);const cookie=await f.login();
  const migrated=(await (await f.request('/api/orders','GET',undefined,cookie)).json())[0];
  assert.equal(migrated.id,order.id);assert.equal(migrated.createdAt,createdAt);assert.equal(migrated.totalPrice,100.25);assert.equal(migrated.status,'reserved');
  assert.equal(migrated.customLabel,order.customLabel);assert.equal(migrated.jarName,order.jarName);assert.equal(migrated.ingredientsBreakdown[0].price,60.25);
  const row=(await f.storage.pool.query('SELECT pricing_source,total_amount FROM orders WHERE id=$1',[order.id])).rows[0];
  assert.equal(row.pricing_source,'historical');assert.equal(row.total_amount,'100.2500');
  assert.equal((await f.storage.pool.query('SELECT count(*)::int AS count FROM jaarmo_leads_legacy')).rows[0].count,2);
  assert.equal((await f.storage.pool.query("SELECT to_regclass('jaarmo_leads') AS name")).rows[0].name,null);
  assert.equal((await f.storage.pool.query('SELECT notes FROM inquiries WHERE id=$1',[inquiry.id])).rows[0].notes,inquiry.notes);
  await f.restart();
  assert.equal((await f.storage.pool.query('SELECT id FROM orders')).rowCount,1);
  assert.equal((await f.storage.pool.query('SELECT version FROM schema_migrations')).rowCount,4);
  await f.request('/api/orders/'+order.id,'DELETE',{},cookie);await f.restart();
  assert.equal((await f.storage.pool.query('SELECT id FROM orders')).rowCount,0);
  assert.equal((await f.storage.pool.query('SELECT id FROM jaarmo_leads_legacy')).rowCount,2);
});

test('a failed migration rolls back DDL and retains the original source records',async()=>{
  const schema='test_'+randomBytes(10).toString('hex');
  const owner=new pg.Pool({connectionString:process.env.DATABASE_URL});await owner.query('CREATE SCHEMA '+schema);
  const url=new URL(process.env.DATABASE_URL);url.searchParams.set('options','-c search_path='+schema);
  const pool=new pg.Pool({connectionString:url.toString()});
  try {
    await pool.query('CREATE TABLE jaarmo_leads(id TEXT PRIMARY KEY,data JSONB NOT NULL,created_at TIMESTAMPTZ NOT NULL)');
    await pool.query('INSERT INTO jaarmo_leads VALUES($1,$2,$3)',['invalid-historical-order',JSON.stringify({totalPrice:-1,mobile:'123',createdAt:'2025-01-01T00:00:00Z'}),'2025-01-01T00:00:00Z']);
    await assert.rejects(migrate(pool),/invalid_amount/);
    assert.equal((await pool.query("SELECT to_regclass('orders') AS name")).rows[0].name,null);
    assert.equal((await pool.query('SELECT id FROM jaarmo_leads')).rowCount,1);
  } finally {await pool.end();await owner.query('DROP SCHEMA '+schema+' CASCADE');await owner.end();}
});

test('appearance uploads persist and reset without rebuilding; public writes are rejected', async t => {
  const f=await fixture(t);
  const cookie=await f.login();
  const response=await fetch(f.base+'/api/uploads',{method:'POST',headers:{Origin:'https://jaarmo.test',Cookie:cookie,'Content-Type':'image/png'},body:png});
  assert.equal(response.status,201);
  const {url}=await response.json();
  const body={value:{heroBackgroundUrl:url},revision:0};
  assert.equal((await f.request('/api/state/appearance','PUT',body)).status,401);
  assert.equal((await f.request('/api/state/appearance','PUT',{...body,value:{heroBackgroundUrl:'javascript:alert(1)'}},cookie)).status,400);
  assert.equal((await f.request('/api/state/appearance','PUT',body,cookie)).status,200);
  await f.restart();
  const state=await (await f.request('/api/state')).json();
  assert.equal(state.appearance.value.heroBackgroundUrl,url);
  assert.equal((await f.request(url)).status,200);
  assert.equal((await f.request('/api/state/appearance','PUT',{value:{heroBackgroundUrl:''},revision:1},cookie)).status,200);
  assert.equal((await (await f.request('/api/state')).json()).appearance.value.heroBackgroundUrl,'');
});

 test('showroom purchases use catalog prices, retain product references and survive restart',async t=>{
   const f=await fixture(t),cookie=await f.login();
   const products=[{id:'daily',name:'Daily',price:1665000,weight:'340',ingredients:['Fig','Cashew']},{id:'unpriced',name:'Break',price:0}];
   assert.equal((await f.request('/api/state/products','PUT',{value:products,revision:0},cookie)).status,200);
   const input={id:'JM-'+randomUUID(),orderType:'prefilled_jar',productId:'daily',mobile:'09123456789',fullName:'Customer',totalPrice:1};
   const response=await f.request('/api/orders','POST',input);assert.equal(response.status,201);
   const order=await response.json();assert.equal(order.totalPrice,1665000);assert.equal(order.productId,'daily');
   assert.equal(order.jarName,'Daily');assert.equal(order.jarSize,'340');
   assert.equal((await f.request('/api/orders','POST',input)).status,200);
   for(const id of ['unpriced','missing']) assert.equal((await f.request('/api/orders','POST',{...input,id:'JM-'+randomUUID(),productId:id})).status,400);
   const line=(await f.storage.pool.query('SELECT * FROM order_items WHERE order_id=$1',[order.id])).rows[0];
   assert.equal(line.pricing_source,'catalog');assert.equal(line.product_reference,'daily');assert.equal(line.packaging_amount,null);
   await f.restart();const saved=await (await f.request('/api/orders','GET',undefined,cookie)).json();
   assert.equal(saved[0].totalPrice,1665000);assert.equal(saved[0].productId,'daily');
   await assert.rejects(f.storage.pool.query('UPDATE orders SET total_amount=1 WHERE id=$1',[order.id]),err=>err.code==='23514');
 });

test('social links require admin, reject unsafe URLs, and persist across restart',async t=>{
  const f=await fixture(t),cookie=await f.login();
  const value={instagram:'https://instagram.com/jaarmo',telegram:'',whatsapp:'https://wa.me/989123456789',linkedin:'',x:''};
  assert.equal((await f.request('/api/state/socials','PUT',{value,revision:0})).status,401);
  for(const url of ['javascript:alert(1)','http://example.com','https://user:password@example.com']) assert.equal((await f.request('/api/state/socials','PUT',{value:{instagram:url},revision:0},cookie)).status,400);
  assert.equal((await f.request('/api/state/socials','PUT',{value,revision:0},cookie)).status,200);
  await f.restart();assert.deepEqual((await (await f.request('/api/state')).json()).socials.value,value);
});

function providerFixture(){
  const codes=new Map(),calls=[];
  return {codes,calls,
    async sms(settings,phone,code){assert.equal(settings.config.smsTemplateId,156966);assert.equal(settings.config.smsParameter,'OTP');codes.set(phone,code);},
    async start(method,settings,payment,order,callback){calls.push({method,payment,callback});return {authority:'authority-'+payment.id,url:'https://payment.example/'+payment.id};},
    async verify(method,settings,payment,data){if(data.simulateTimeout)throw Object.assign(new Error('provider_unavailable'),{status:502});return {paid:data.proof==='verified',reference:'ref-'+payment.id,type:method==='digipay'?13:null};},
    async deliver(){calls.push({delivery:true});}
  };
}
async function setupCommerce(t){
  const providers=providerFixture(),f=await fixture(t,[],{providers}),admin=await f.login();
  const settings=await (await f.request('/api/admin/commerce/settings','GET',undefined,admin)).json();
  const value={...settings,config:{...settings.config,smsEnabled:true,cardEnabled:true,cardNumber:'6037991234567890',cardHolder:'Jaarmo',zarinpalEnabled:true,digipayEnabled:true},secrets:{smsApiKey:'private-sms-key',zarinpalMerchantId:'private-merchant',digipayUsername:'merchant',digipayPassword:'private-password',digipayClientId:'private-client',digipayClientSecret:'private-secret'}};
  assert.equal((await f.request('/api/admin/commerce/settings','PUT',value,admin)).status,200);
  const loginCustomer=async(phone)=>{
    const request=await f.request('/api/customer/otp/request','POST',{phone});assert.equal(request.status,200);
    const {challengeId}=await request.json();
    const response=await f.request('/api/customer/otp/verify','POST',{phone,challengeId,code:providers.codes.get(phone)});assert.equal(response.status,200);
    return {cookie:response.headers.get('set-cookie').split(';')[0],customer:(await response.json()).customer,challengeId};
  };
  await f.request('/api/state/products','PUT',{value:[{id:'daily',name:'Daily',price:1665000,weight:'340'}],revision:0},admin);
  const buy=async(cookie,id='JM-'+randomUUID())=>{
    const addresses=await (await f.request('/api/customer/addresses','POST',{label:'Home',recipient_name:'Customer',phone:'09123456789',province:'Tehran',city:'Tehran',postal_code:'1234567890',address_line:'Original street',is_default:false},cookie)).json();
    const address=addresses.find(a=>a.label==='Home');
    const response=await f.request('/api/orders','POST',{id,productId:'daily',orderType:'prefilled_jar',mobile:'09123456789',fullName:'Customer',addressId:address.id,addressRevision:address.revision},cookie);
    assert.equal(response.status,201);return response.json();
  };
  return {f,admin,providers,loginCustomer,buy};
}
test('customer OTP login is single-use, rate-limited, expiring and phone-normalized',async t=>{
  const {f,providers,loginCustomer}=await setupCommerce(t);
  const login=await loginCustomer('09121111111');
  assert.equal((await f.request('/api/customer/session','GET',undefined,login.cookie)).status,200);
  assert.equal((await f.request('/api/customer/otp/verify','POST',{phone:'09121111111',challengeId:login.challengeId,code:providers.codes.get('09121111111')})).status,401);
  assert.equal((await f.request('/api/customer/otp/request','POST',{phone:'09121111111'})).status,429);
  const response=await f.request('/api/customer/otp/request','POST',{phone:'+989122222222'});assert.equal(response.status,200);
  const {challengeId}=await response.json();
  for(let i=0;i<5;i++)assert.equal((await f.request('/api/customer/otp/verify','POST',{phone:'09122222222',challengeId,code:'000000'})).status,401);
  assert.equal((await f.request('/api/customer/otp/verify','POST',{phone:'09122222222',challengeId,code:providers.codes.get('09122222222')})).status,401);
  const third=await f.request('/api/customer/otp/request','POST',{phone:'09123333333'}),id=(await third.json()).challengeId;
  await f.storage.pool.query("UPDATE customer_otps SET expires_at=now()-interval '1 second' WHERE id=$1",[id]);
  assert.equal((await f.request('/api/customer/otp/verify','POST',{phone:'09123333333',challengeId:id,code:providers.codes.get('09123333333')})).status,401);
  await f.restart();assert.equal((await f.request('/api/customer/session','GET',undefined,login.cookie)).status,200);
  await f.request('/api/customer/logout','POST',{},login.cookie);assert.equal((await f.request('/api/customer/session','GET',undefined,login.cookie)).status,401);
});
test('commerce settings are encrypted, admin-only, revisioned, and absent from public state',async t=>{
  const {f,admin}=await setupCommerce(t);
  assert.equal((await f.request('/api/admin/commerce/settings')).status,401);
  const settings=await (await f.request('/api/admin/commerce/settings','GET',undefined,admin)).json();
  assert.equal(settings.config.smsTemplateId,156966);assert.equal(settings.configured.smsApiKey,true);assert.equal(settings.secrets,undefined);
  const cipher=(await f.storage.pool.query('SELECT secrets FROM commerce_settings')).rows[0].secrets;
  assert.ok(!cipher.includes('private-sms-key'));assert.ok(!JSON.stringify(await (await f.request('/api/state')).json()).includes('private-sms-key'));
  assert.equal((await f.request('/api/admin/commerce/settings','PUT',{...settings,revision:0},admin)).status,409);
  const publicData=await (await f.request('/api/commerce/public')).json();assert.deepEqual(publicData.methods,['card','zarinpal','digipay']);assert.ok(!JSON.stringify(publicData).includes('private-'));
});
test('orders require a verified customer and cannot be read or paid by another customer',async t=>{
  const {f,admin,loginCustomer,buy}=await setupCommerce(t),a=await loginCustomer('09121111111'),b=await loginCustomer('09122222222');
  const input={id:'JM-'+randomUUID(),productId:'daily',orderType:'prefilled_jar',mobile:'09123456789',fullName:'Customer'};
  for(const path of ['/api/orders','/api/leads'])assert.equal((await f.request(path,'POST',input)).status,401);
  const order=await buy(a.cookie);assert.equal(order.currency,'IRT');assert.equal(order.mobile,'09121111111');
  const mine=await (await f.request('/api/customer/orders','GET',undefined,a.cookie)).json();assert.equal(mine.length,1);
  assert.equal((await (await f.request('/api/customer/orders','GET',undefined,b.cookie)).json()).length,0);
  assert.equal((await f.request('/api/payments/start','POST',{orderId:order.id,method:'card'},b.cookie)).status,404);
  assert.equal((await f.request('/api/admin/commerce/customers','GET',undefined,a.cookie)).status,401);
  const list=await (await f.request('/api/admin/commerce/customers','GET',undefined,admin)).json();assert.equal(list.length,2);
});
test('private card receipts are reviewed once, rejected receipts can be retried, fulfillment requires payment',async t=>{
  const {f,admin,loginCustomer,buy}=await setupCommerce(t),a=await loginCustomer('09121111111'),b=await loginCustomer('09122222222'),order=await buy(a.cookie);
  assert.equal((await f.request('/api/admin/commerce/orders/'+order.id+'/status','PUT',{status:'shipped'},admin)).status,409);
  const start=await (await f.request('/api/payments/start','POST',{orderId:order.id,method:'card'},a.cookie)).json();
  assert.equal((await f.request('/api/payments/start','POST',{orderId:order.id,method:'zarinpal'},a.cookie)).status,409);
  const upload=()=>fetch(f.base+'/api/customer/payments/'+start.id+'/receipt',{method:'POST',headers:{Origin:'https://jaarmo.test',Cookie:a.cookie,'Content-Type':'image/png'},body:png});
  assert.equal((await upload()).status,200);assert.equal((await upload()).status,409);
  assert.equal((await f.request('/api/customer/payments/'+start.id+'/receipt')).status,401);
  assert.equal((await f.request('/api/customer/payments/'+start.id+'/receipt','GET',undefined,b.cookie)).status,404);
  assert.equal((await f.request('/api/customer/payments/'+start.id+'/receipt','GET',undefined,a.cookie)).status,200);
  assert.equal((await f.request('/api/admin/commerce/payments/'+start.id+'/receipt','GET',undefined,admin)).status,200);
  const key=(await f.storage.pool.query('SELECT receipt_key FROM payments WHERE id=$1',[start.id])).rows[0].receipt_key;
  assert.equal((await f.request('/api/images/'+key)).status,404);
  assert.equal((await f.request('/api/admin/commerce/payments/'+start.id+'/review','POST',{decision:'reject',note:'Unreadable'},admin)).status,200);
  const retry=await (await f.request('/api/payments/start','POST',{orderId:order.id,method:'card'},a.cookie)).json();
  assert.notEqual(retry.id,start.id);
  assert.equal((await fetch(f.base+'/api/customer/payments/'+retry.id+'/receipt',{method:'POST',headers:{Origin:'https://jaarmo.test',Cookie:a.cookie,'Content-Type':'image/png'},body:png})).status,200);
  const decisions=await Promise.all([1,2].map(()=>f.request('/api/admin/commerce/payments/'+retry.id+'/review','POST',{decision:'approve'},admin)));
  assert.deepEqual(decisions.map(r=>r.status).sort(),[200,409]);
  assert.equal((await f.request('/api/payments/start','POST',{orderId:order.id,method:'card'},a.cookie)).status,409);
  assert.equal((await f.request('/api/admin/commerce/orders/'+order.id+'/status','PUT',{status:'shipped',trackingNumber:'123456'},admin)).status,200);
  const current=(await (await f.request('/api/customer/orders','GET',undefined,a.cookie)).json())[0];assert.equal(current.fulfillment_status,'shipped');assert.equal(current.tracking_number,'123456');
  assert.equal((await f.request('/api/admin/commerce/orders/'+order.id+'/status','PUT',{status:'cancelled'},admin)).status,409);
  assert.equal((await f.storage.pool.query("SELECT id FROM payment_events WHERE payment_id=$1 AND event='approve'",[retry.id])).rowCount,1);
});
test('gateway callbacks need server verification and cannot duplicate settlement',async t=>{
  const {f,admin,providers,loginCustomer,buy}=await setupCommerce(t),a=await loginCustomer('09121111111');
  for(const method of ['zarinpal','digipay']){
    const order=await buy(a.cookie),start=await (await f.request('/api/payments/start','POST',{orderId:order.id,method},a.cookie)).json();
    const call=providers.calls.find(c=>c.payment?.id===start.id);assert.equal(call.payment.amount_rial,'16650000');
    const invalid=new URL(call.callback);invalid.searchParams.set('token','00'.repeat(32));assert.equal((await fetch(f.base+invalid.pathname+invalid.search)).status,404);
    const endpoint=new URL(call.callback);endpoint.searchParams.set('proof','verified');
    const run=()=>fetch(f.base+endpoint.pathname+endpoint.search,{redirect:'manual'});
    assert.equal((await run()).status,303);assert.equal((await run()).status,303);
    assert.equal((await f.storage.pool.query("SELECT id FROM payments WHERE order_id=$1 AND status='paid'",[order.id])).rowCount,1);
    const events=await f.storage.pool.query("SELECT id FROM payment_events WHERE payment_id=$1 AND event='verified'",[start.id]);assert.equal(events.rowCount,1);
    if(method==='digipay'){assert.equal((await f.request('/api/admin/commerce/orders/'+order.id+'/status','PUT',{status:'delivered'},admin)).status,200);assert.ok(providers.calls.some(c=>c.delivery));}
  }
});

test('gateway verification outages stay unpaid and can be safely reconciled by the owner',async t=>{
  const {f,providers,loginCustomer,buy}=await setupCommerce(t),a=await loginCustomer('09121111111'),b=await loginCustomer('09122222222'),order=await buy(a.cookie);
  const start=await (await f.request('/api/payments/start','POST',{orderId:order.id,method:'zarinpal'},a.cookie)).json();
  const call=providers.calls.find(c=>c.payment?.id===start.id),url=new URL(call.callback);url.searchParams.set('Authority','authority-'+start.id);url.searchParams.set('Status','OK');
  let offline=true;
  providers.verify=async()=>{if(offline)throw Object.assign(new Error('provider_unavailable'),{status:502});return {paid:true,reference:'confirmed'};};
  assert.equal((await fetch(f.base+url.pathname+url.search,{redirect:'manual'})).status,303);
  assert.equal((await f.storage.pool.query('SELECT status FROM payments WHERE id=$1',[start.id])).rows[0].status,'pending');
  assert.equal((await f.request('/api/customer/payments/'+start.id+'/recheck','POST',{},b.cookie)).status,404);
  offline=false;
  const result=await f.request('/api/customer/payments/'+start.id+'/recheck','POST',{},a.cookie);assert.equal(result.status,200);assert.equal((await result.json()).status,'paid');
});

test('customer addresses are private, revisioned, normalized and have one default after edits and deletion',async t=>{
 const {f,loginCustomer}=await setupCommerce(t),a=await loginCustomer('09121111111'),b=await loginCustomer('09122222222');
 const value={label:'خانه',recipient_name:'مشتری',phone:'۰۹۱۲۱۱۱۱۱۱۱',province:'تهران',city:'تهران',postal_code:'۱۲۳۴۵۶۷۸۹۰',address_line:'خیابان بهار',building:'12',unit:'3',is_default:false};
 assert.equal((await f.request('/api/customer/addresses')).status,401);
 const created=await f.request('/api/customer/addresses','POST',value,a.cookie);assert.equal(created.status,201);
 let rows=await created.json();assert.equal(rows.length,1);assert.equal(rows[0].is_default,true);assert.equal(rows[0].phone,'09121111111');assert.equal(rows[0].postal_code,'1234567890');
 const first=rows[0];
 assert.equal((await (await f.request('/api/customer/addresses','GET',undefined,b.cookie)).json()).length,0);
 assert.equal((await f.request('/api/customer/addresses/'+first.id,'PUT',{...value,revision:0},b.cookie)).status,404);
 assert.equal((await f.request('/api/customer/addresses/'+first.id,'DELETE',{revision:0},b.cookie)).status,404);
 const second=await f.request('/api/customer/addresses','POST',{...value,label:'کار',is_default:true},a.cookie);assert.equal(second.status,201);rows=await second.json();assert.equal(rows.filter(row=>row.is_default).length,1);assert.equal(rows[0].label,'کار');
 assert.equal((await f.request('/api/customer/addresses/'+first.id,'PUT',{...value,revision:0,is_default:true},a.cookie)).status,409);
 const current=rows.find(row=>row.id===first.id);
 const updated=await f.request('/api/customer/addresses/'+first.id,'PUT',{...current,label:'خانه جدید',is_default:true},a.cookie);assert.equal(updated.status,200);rows=await updated.json();assert.equal(rows[0].label,'خانه جدید');assert.equal(rows.filter(row=>row.is_default).length,1);
 assert.equal((await f.request('/api/customer/addresses','POST',{...value,postal_code:'123'},a.cookie)).status,400);
 assert.equal((await f.request('/api/customer/addresses','POST',{...value,phone:'123'},a.cookie)).status,400);
 assert.equal((await f.request('/api/customer/addresses','POST',{...value,address_line:''},a.cookie)).status,400);
 const deleting=rows[0];const deleted=await f.request('/api/customer/addresses/'+deleting.id,'DELETE',{revision:deleting.revision},a.cookie);assert.equal(deleted.status,200);rows=await deleted.json();assert.equal(rows.length,1);assert.equal(rows[0].is_default,true);
 await f.restart();const persisted=await (await f.request('/api/customer/addresses','GET',undefined,a.cookie)).json();assert.equal(persisted.length,1);assert.equal(persisted[0].label,'کار');
});
test('order details remain customer-scoped and address-book edits preserve order delivery snapshots',async t=>{
 const {f,loginCustomer}=await setupCommerce(t),a=await loginCustomer('09121111111'),b=await loginCustomer('09122222222');
 const address={label:'Home',recipient_name:'Customer',phone:'09121111111',province:'Tehran',city:'Tehran',postal_code:'1234567890',address_line:'Original street',building:'1',unit:'2',is_default:true};
 const saved=(await (await f.request('/api/customer/addresses','POST',address,a.cookie)).json())[0];
 const response=await f.request('/api/orders','POST',{id:'JM-'+randomUUID(),productId:'daily',orderType:'prefilled_jar',mobile:a.customer.phone,fullName:'Customer',addressId:saved.id,addressRevision:saved.revision},a.cookie);assert.equal(response.status,201);const order=await response.json();
 const changed=await f.request('/api/customer/addresses/'+saved.id,'PUT',{...saved,address_line:'New street'},a.cookie);assert.equal(changed.status,200);
 const detail=await f.request('/api/customer/orders/'+order.id,'GET',undefined,a.cookie);assert.equal(detail.status,200);const snapshot=await detail.json();assert.ok(snapshot.shippingAddress.includes('Original street'));assert.ok(!snapshot.shippingAddress.includes('New street'));assert.deepEqual(snapshot.delivery,{method:'courier',payment:'on_delivery',fee:null,city:'Tehran'});assert.deepEqual(snapshot.payments,[]);
 assert.equal((await f.request('/api/customer/orders/'+order.id,'GET',undefined,b.cookie)).status,404);
 assert.equal((await f.request('/api/customer/orders/'+order.id)).status,401);
});

test('checkout requires an owned current address, derives postpaid delivery and never charges freight',async t=>{
 const {f,loginCustomer}=await setupCommerce(t),a=await loginCustomer('09121111111'),b=await loginCustomer('09122222222');
 const input={id:'JM-'+randomUUID(),productId:'daily',orderType:'prefilled_jar',mobile:a.customer.phone,fullName:'Ignored',shippingAddress:'Forged address',delivery:{method:'courier',fee:999999,payment:'prepaid'}};
 assert.equal((await f.request('/api/orders','POST',input,a.cookie)).status,400);
 let addresses=await (await f.request('/api/customer/addresses','POST',{label:'Home',recipient_name:'Recipient',phone:'09123333333',province:'تهران',city:'کرج',postal_code:'1234567890',address_line:'Real address',is_default:true},a.cookie)).json();
 const address=addresses[0],body={...input,addressId:address.id,addressRevision:address.revision};
 assert.equal((await f.request('/api/orders','POST',body,b.cookie)).status,404);
 assert.equal((await f.request('/api/orders','POST',{...body,addressRevision:99},a.cookie)).status,409);
 const response=await f.request('/api/orders','POST',body,a.cookie);assert.equal(response.status,201);const order=await response.json();
 assert.equal(order.fullName,'Recipient');assert.equal(order.mobile,a.customer.phone);assert.ok(order.shippingAddress.includes('Real address'));assert.ok(order.shippingAddress.includes('09123333333'));assert.ok(!order.shippingAddress.includes('Forged'));
 assert.deepEqual(order.delivery,{method:'post',payment:'on_delivery',fee:null,city:'کرج'});assert.equal(order.totalPrice,1665000);
 const retry=await f.request('/api/orders','POST',body,a.cookie);assert.equal(retry.status,200);assert.equal((await retry.json()).id,order.id);
 const payment=await (await f.request('/api/payments/start','POST',{orderId:order.id,method:'card'},a.cookie)).json();assert.equal(Number((await f.storage.pool.query('SELECT amount_rial FROM payments WHERE id=$1',[payment.id])).rows[0].amount_rial),16650000);
 addresses=await (await f.request('/api/customer/addresses/'+address.id,'PUT',{...address,city:'تهران'},a.cookie)).json();const changed=addresses[0];
 const next=await f.request('/api/orders','POST',{...body,id:'JM-'+randomUUID(),addressRevision:changed.revision},a.cookie);assert.equal(next.status,201);assert.deepEqual((await next.json()).delivery,{method:'courier',payment:'on_delivery',fee:null,city:'تهران'});
 const original=await (await f.request('/api/customer/orders/'+order.id,'GET',undefined,a.cookie)).json();assert.equal(original.delivery.method,'post');assert.ok(original.shippingAddress.includes('کرج'));
});

test('customer photo gallery is admin-managed, validated, revisioned and publicly persistent',async t=>{
 const f=await fixture(t),admin=await f.login();
 assert.deepEqual((await (await f.request('/api/state')).json()).gallery.value,[]);
 assert.equal((await f.request('/api/state/gallery','PUT',{value:[],revision:0})).status,401);
 const upload=await fetch(f.base+'/api/uploads',{method:'POST',headers:{Origin:'https://jaarmo.test',Cookie:admin,'Content-Type':'image/png'},body:png});assert.equal(upload.status,201);const {url}=await upload.json();
 const photos=[{id:randomUUID(),url,caption:'A lovely customer moment'},{id:randomUUID(),url,caption:'Another moment'}];
 assert.equal((await f.request('/api/state/gallery','PUT',{value:photos,revision:0},admin)).status,200);
 assert.deepEqual((await (await f.request('/api/state')).json()).gallery.value,photos);
 assert.equal((await f.request('/api/state/gallery','PUT',{value:[],revision:0},admin)).status,409);
 for(const value of [[{...photos[0],url:'https://example.com/photo.png'}],[{...photos[0],caption:'x'.repeat(181)}],[photos[0],photos[0]],Array.from({length:151},()=>({...photos[0],id:randomUUID()}))])assert.equal((await f.request('/api/state/gallery','PUT',{value,revision:1},admin)).status,400);
 assert.equal((await f.request('/api/state/gallery','PUT',{value:[photos[1]],revision:1},admin)).status,200);
 await f.restart();assert.deepEqual((await (await f.request('/api/state')).json()).gallery.value,[photos[1]]);
 assert.equal((await fetch(f.base+url)).status,200);
});

test('gallery row settings are admin-only, bounded, revisioned and persistent',async t=>{
 const f=await fixture(t),admin=await f.login();
 assert.deepEqual((await (await f.request('/api/state')).json()).gallerySettings.value,{rows:5});
 assert.equal((await f.request('/api/state/gallerySettings','PUT',{value:{rows:7},revision:0})).status,401);
 for(const value of [{rows:0},{rows:11},{rows:1.5},{rows:'5'},{rows:5,other:true}])assert.equal((await f.request('/api/state/gallerySettings','PUT',{value,revision:0},admin)).status,400);
 assert.equal((await f.request('/api/state/gallerySettings','PUT',{value:{rows:7},revision:0},admin)).status,200);
 assert.equal((await f.request('/api/state/gallerySettings','PUT',{value:{rows:3},revision:0},admin)).status,409);
 await f.restart();assert.deepEqual((await (await f.request('/api/state')).json()).gallerySettings.value,{rows:7});
});
