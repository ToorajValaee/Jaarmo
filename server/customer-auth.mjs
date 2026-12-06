import { randomBytes, randomInt, randomUUID, createHash, timingSafeEqual } from 'node:crypto';
import { reply, readJson, checkOrigin } from './http.mjs';
export function normalizePhone(value) {
  let phone=typeof value==='string'?value.replace(/[۰-۹]/g,n=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(n))).replace(/[٠-٩]/g,n=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(n))).replace(/[\s()-]/g,''):'';
  if(phone.startsWith('+98'))phone='0'+phone.slice(3);else if(phone.startsWith('0098'))phone='0'+phone.slice(4);
  if(!/^09\d{9}$/.test(phone))throw Object.assign(new Error('invalid_phone'),{status:400});return phone;
}
const hash=value=>createHash('sha256').update(value).digest('hex');
export function customerAuth(storage,settings,providers,{publicOrigin,secureCookies=true}={}) {
  const cookieName=secureCookies?'__Host-jaarmo_customer':'jaarmo_customer';
  const cookie=(value,age)=>`${cookieName}=${value}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${age}${secureCookies?'; Secure':''}`;
  const token=req=>(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(cookieName+'='))?.slice(cookieName.length+1)||'';
  const authenticated=async req=>{const value=token(req);if(!/^[a-f0-9]{64}$/.test(value))return null;return (await storage.pool.query('SELECT c.id,c.phone,c.full_name FROM customer_sessions s JOIN customers c ON c.id=s.customer_id WHERE s.token_hash=$1 AND s.expires_at>now()',[hash(value)])).rows[0]||null;};
  const handler=async(req,res)=>{
    const path=req.url.split('?')[0];
    if(path==='/api/customer/session'&&req.method==='GET'){const customer=await authenticated(req);return reply(res,customer?200:401,customer?{customer}:{error:'login_required'});}
    if(req.method!=='POST')return reply(res,405,{error:'method_not_allowed'});
    if(!checkOrigin(req,publicOrigin)||!req.headers['content-type']?.startsWith('application/json'))return reply(res,403,{error:'forbidden'});
    if(path==='/api/customer/logout'){await storage.pool.query('DELETE FROM customer_sessions WHERE token_hash=$1',[hash(token(req))]);res.setHeader('Set-Cookie',cookie('',0));return reply(res,200,{ok:true});}
    const body=await readJson(req,8192),phone=normalizePhone(body.phone),ip=req.headers['x-real-ip']||req.socket.remoteAddress;
    if(!await storage.attempt('customer:'+path+':ip:'+ip,30,900))return reply(res,429,{error:'too_many_attempts'});
    if(path==='/api/customer/otp/request'){
      const current=await settings.read();if(!settings.availability(current).sms)return reply(res,503,{error:'sms_not_configured'});
      if(!await storage.attempt('otp:minute:'+phone,1,60)||!await storage.attempt('otp:hour:'+phone,5,3600))return reply(res,429,{error:'too_many_attempts'});
      const id=randomUUID(),otp=String(randomInt(100000,1000000));
      await storage.pool.query('UPDATE customer_otps SET consumed=true WHERE phone=$1 AND NOT consumed',[phone]);
      await storage.pool.query("INSERT INTO customer_otps(id,phone,code_hash,expires_at) VALUES($1,$2,$3,now()+interval '5 minutes')",[id,phone,settings.box.digest(id+':'+otp)]);
      try {await providers.sms(current,phone,otp);}catch(error){await storage.pool.query('UPDATE customer_otps SET consumed=true WHERE id=$1',[id]);throw error;}
      return reply(res,200,{challengeId:id,retryAfter:60});
    }
    if(path!=='/api/customer/otp/verify')return reply(res,404,{error:'not_found'});
    if(typeof body.challengeId!=='string'||!/^[a-f0-9-]{36}$/i.test(body.challengeId)||typeof body.code!=='string'||!/^\d{6}$/.test(body.code))return reply(res,400,{error:'invalid_code'});
    const client=await storage.pool.connect();let customer;
    try {
      await client.query('BEGIN');
      const row=(await client.query('SELECT * FROM customer_otps WHERE id=$1 AND phone=$2 FOR UPDATE',[body.challengeId,phone])).rows[0];
      if(!row||row.consumed||row.attempts>=5||Date.parse(row.expires_at)<=Date.now()){await client.query('ROLLBACK');return reply(res,401,{error:'invalid_code'});}
      const valid=timingSafeEqual(Buffer.from(row.code_hash,'hex'),Buffer.from(settings.box.digest(row.id+':'+body.code),'hex'));
      await client.query('UPDATE customer_otps SET attempts=attempts+1,consumed=$2 WHERE id=$1',[row.id,valid]);
      if(!valid){await client.query('COMMIT');return reply(res,401,{error:'invalid_code'});}
      customer=(await client.query('INSERT INTO customers(id,phone) VALUES($1,$2) ON CONFLICT(phone) DO UPDATE SET last_login_at=now() RETURNING id,phone,full_name',[randomUUID(),phone])).rows[0];
      const value=randomBytes(32).toString('hex');
      await client.query("INSERT INTO customer_sessions(token_hash,customer_id,expires_at) VALUES($1,$2,now()+interval '30 days')",[hash(value),customer.id]);
      await client.query('COMMIT');res.setHeader('Set-Cookie',cookie(value,30*86400));
      return reply(res,200,{customer});
    } catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
  };
  return {authenticated,handler};
}
