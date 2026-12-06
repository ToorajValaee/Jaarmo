// Isolated visual QA server. Uses a random test schema and mock providers; never sends SMS or moves money.
import {createServer} from 'node:http';
import {randomBytes,randomUUID} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import pg from 'pg';
import {connectStorage} from '../storage.mjs';
import {createAuth} from '../auth.mjs';
import {createDataHandler} from '../data.mjs';
import {addressService} from '../customer-addresses.mjs';
import {createCommerce} from '../commerce.mjs';
import {reply} from '../http.mjs';
import {prepareLead} from '../data.mjs';
const schema='test_preview_'+randomBytes(8).toString('hex'),owner=new pg.Pool({connectionString:process.env.DATABASE_URL});
await owner.query('CREATE SCHEMA '+schema);
const url=new URL(process.env.DATABASE_URL);url.searchParams.set('options','-c search_path='+schema);
const storage=await connectStorage({...process.env,DATABASE_URL:url.toString(),REDIS_PREFIX:schema+':',LEGACY_AUTH_DB:''});
const auth=await createAuth({storage,username:'preview-admin',password:'preview-password-123!',secureCookies:false,publicOrigin:'http://127.0.0.1:3307'});
const providers={async sms(settings,phone,code){await writeFile('/tmp/jaarmo-preview-otp',code);},async start(){throw Error('Preview does not contact payment providers');},async verify(){return {paid:false};},async deliver(){}};
const commerce=createCommerce(storage,auth,{publicOrigin:'http://127.0.0.1:3307',secureCookies:false,encryptionKey:'ab'.repeat(32),providers});
await commerce.settings.save({revision:0,config:{smsEnabled:true,cardEnabled:true,cardNumber:'6037991234567890',cardHolder:'Jaarmo preview',bankName:'Preview bank'},secrets:{smsApiKey:'preview-only'}});
const snapshot=await (await fetch('https://jaarmo.ir/api/state')).json();
for(const [key,entry] of Object.entries(snapshot))await storage.pool.query('UPDATE jaarmo_documents SET value=$2 WHERE key=$1',[key,JSON.stringify(entry.value)]);
const customer={id:randomUUID(),phone:'09120000000',full_name:'مشتری آزمایشی'};
await storage.pool.query('INSERT INTO customers(id,phone,full_name) VALUES($1,$2,$3)',[customer.id,customer.phone,customer.full_name]);
const addressBook=addressService(storage.pool);
await addressBook.save(customer.id,{label:'خانه',recipient_name:customer.full_name,phone:customer.phone,province:'تهران',city:'تهران',postal_code:'1234567890',address_line:'خیابان ولیعصر، خیابان پارک، کوچه بهار',building:'۱۲',unit:'۳',is_default:true});
await addressBook.save(customer.id,{label:'محل کار',recipient_name:customer.full_name,phone:customer.phone,province:'تهران',city:'تهران',postal_code:'1234567891',address_line:'خیابان شریعتی، خیابان گلستان',building:'۲۸',unit:'۵',is_default:false});
for(let i=0;i<3;i++){
 const lead=prepareLead({id:'JM-'+randomUUID(),productId:snapshot.products.value[0].id,orderType:'prefilled_jar',mobile:customer.phone,fullName:customer.full_name},snapshot);
 lead.shippingAddress='تهران، خیابان ولیعصر، پلاک ۱۲، واحد ۳';
 const {receipt}=await commerce.createOrder(lead,customer);
 if(i===0)await storage.pool.query("UPDATE orders SET fulfillment_status='delivered',tracking_number='123456789012' WHERE id=$1",[receipt.id]);
 if(i<2){const id=randomUUID();await storage.pool.query("INSERT INTO payments(id,order_id,customer_id,method,status,amount_rial,callback_token,reference,reviewed_by) VALUES($1,$2,$3,'card',$4,16650000,$5,$6,$7)",[id,receipt.id,customer.id,i===0?'paid':'review',randomBytes(32).toString('hex'),i===0?'PREVIEW-123':null,i===0?'preview-admin':null]);}
}
const data=createDataHandler(storage,auth,'http://127.0.0.1:3307',commerce),root=resolve('/app/dist');
const server=createServer(async(req,res)=>{
 try{
  if(req.url.startsWith('/api/')){if(await commerce.handler(req,res))return;await(req.url.startsWith('/api/auth/')?auth.handler(req,res):data(req,res));return;}
  let path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!path.startsWith(root+'/'))path=root+'/index.html';
  let content;try{content=await readFile(path);}catch{path=root+'/index.html';content=await readFile(path);}
  res.writeHead(200,{'Content-Type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.woff2':'font/woff2'})[extname(path)]||'application/octet-stream'});res.end(content);
 }catch(error){reply(res,error.status||503,{error:error.message});}
});
server.listen(3007,'0.0.0.0',()=>console.log('Isolated accounting UI preview ready.'));
for(const signal of ['SIGTERM','SIGINT'])process.on(signal,()=>server.close(async()=>{await storage.close();await owner.query('DROP SCHEMA '+schema+' CASCADE');await owner.end();process.exit(0);}));
