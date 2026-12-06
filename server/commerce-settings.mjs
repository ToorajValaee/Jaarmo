import { createHmac, createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
export const configDefaults = {smsEnabled:false,smsTemplateId:156966,smsParameter:'OTP',catalogCurrency:'IRT',cardEnabled:false,cardNumber:'',cardHolder:'',bankName:'',cardInstructions:'',zarinpalEnabled:false,zarinpalSandbox:true,digipayEnabled:false};
export const secretKeys=['smsApiKey','zarinpalMerchantId','digipayUsername','digipayPassword','digipayClientId','digipayClientSecret'];
export function secretBox(key) {
  const bytes=Buffer.from(key || '', 'hex');
  const requireKey=()=>{if(bytes.length!==32)throw Object.assign(new Error('encryption_key_missing'),{status:503});};
  return {
    digest(value){requireKey();return createHmac('sha256',bytes).update(value).digest('hex');},
    encrypt(value){requireKey();const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',bytes,iv);const content=Buffer.concat([cipher.update(JSON.stringify(value),'utf8'),cipher.final()]);return Buffer.concat([iv,cipher.getAuthTag(),content]).toString('base64');},
    decrypt(value){if(!value)return {};requireKey();const buffer=Buffer.from(value,'base64'),decipher=createDecipheriv('aes-256-gcm',bytes,buffer.subarray(0,12));decipher.setAuthTag(buffer.subarray(12,28));return JSON.parse(Buffer.concat([decipher.update(buffer.subarray(28)),decipher.final()]).toString());}
  };
}
export function settingsService(pool,key) {
  const box=secretBox(key);
  const read=async(db=pool)=>{const row=(await db.query('SELECT * FROM commerce_settings WHERE id=1')).rows[0];return {config:{...configDefaults,...row.config},secrets:box.decrypt(row.secrets),revision:row.revision};};
  const availability=({config:c,secrets:s})=>({sms:c.smsEnabled&&!!s.smsApiKey,card:c.cardEnabled&&/^\d{16}$/.test(c.cardNumber)&&!!c.cardHolder,zarinpal:c.zarinpalEnabled&&!!s.zarinpalMerchantId,digipay:c.digipayEnabled&&['digipayUsername','digipayPassword','digipayClientId','digipayClientSecret'].every(k=>s[k])});
  return {box,read,availability,async public(){const settings=await read();const ready=availability(settings);return {loginAvailable:ready.sms,methods:['card','zarinpal','digipay'].filter(k=>ready[k]),card:ready.card?{number:settings.config.cardNumber,holder:settings.config.cardHolder,bank:settings.config.bankName,instructions:settings.config.cardInstructions}:null,catalogCurrency:settings.config.catalogCurrency};},
    async admin(){const settings=await read();return {config:settings.config,revision:settings.revision,configured:Object.fromEntries(secretKeys.map(k=>[k,!!settings.secrets[k]])),availability:availability(settings)};},
    async save(body){
      if(!body || !Number.isInteger(body.revision) || !body.config || typeof body.config!=='object')throw Object.assign(new Error('invalid_settings'),{status:400});
      const current=await read(),config={...configDefaults};
      for(const [key,initial] of Object.entries(configDefaults)){
        const value=body.config[key]??current.config[key];
        if(typeof value!==typeof initial || (typeof value==='string'&&value.length>2000))throw Object.assign(new Error('invalid_settings'),{status:400});config[key]=typeof value==='string'?value.trim():value;
      }
      if(!Number.isSafeInteger(config.smsTemplateId)||config.smsTemplateId<=0||!/^\w{1,40}$/.test(config.smsParameter)||!['IRR','IRT'].includes(config.catalogCurrency)|| (config.cardNumber&&!/^\d{16}$/.test(config.cardNumber)))throw Object.assign(new Error('invalid_settings'),{status:400});
      const secrets={...current.secrets};for(const key of secretKeys){const value=body.secrets?.[key];if(value!==undefined){if(typeof value!=='string'||value.length>4000)throw Object.assign(new Error('invalid_settings'),{status:400});if(value.trim())secrets[key]=value.trim();}}
      const result=await pool.query('UPDATE commerce_settings SET config=$1,secrets=$2,revision=revision+1 WHERE id=1 AND revision=$3 RETURNING id',[JSON.stringify(config),box.encrypt(secrets),body.revision]);
      if(!result.rowCount)throw Object.assign(new Error('conflict'),{status:409});return this.admin();
    }
  };
}
