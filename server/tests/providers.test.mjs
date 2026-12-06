import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createProviders,toRial } from '../payment-providers.mjs';
import { normalizePhone } from '../customer-auth.mjs';
import { secretBox } from '../commerce-settings.mjs';
const settings={config:{smsTemplateId:156966,smsParameter:'OTP',zarinpalSandbox:false},secrets:{smsApiKey:'sms-secret',zarinpalMerchantId:'merchant',digipayClientId:'client',digipayClientSecret:'secret',digipayUsername:'username',digipayPassword:'password'}};
const json=value=>new Response(JSON.stringify(value),{headers:{'Content-Type':'application/json'}});
test('Iranian phone normalization, exact currency conversion and encrypted secret storage',()=>{
 assert.equal(normalizePhone('+989121234567'),'09121234567');assert.equal(normalizePhone('۰۹۱۲۱۲۳۴۵۶۷'),'09121234567');assert.throws(()=>normalizePhone('123'));
 assert.equal(toRial('1665000','IRT'),'16650000');assert.equal(toRial('1665000','IRR'),'1665000');assert.throws(()=>toRial('-1'));assert.throws(()=>toRial('0.01','IRT'));
 const box=secretBox('ab'.repeat(32)),encrypted=box.encrypt(settings.secrets);assert.deepEqual(box.decrypt(encrypted),settings.secrets);assert.ok(!encrypted.includes('sms-secret'));
 assert.throws(()=>secretBox('cd'.repeat(32)).decrypt(encrypted));assert.throws(()=>secretBox('').encrypt({}));
});
test('SMS.ir receives the exact OTP template and named parameter, without putting secrets in the URL',async()=>{
 let sent;const providers=createProviders(async(url,init)=>{sent={url,init};return json({status:1});});
 await providers.sms(settings,'09121234567','123456');assert.equal(sent.url,'https://api.sms.ir/v1/send/verify');assert.equal(sent.init.headers['X-API-KEY'],'sms-secret');
 assert.deepEqual(JSON.parse(sent.init.body),{mobile:'09121234567',templateId:156966,parameters:[{name:'OTP',value:'123456'}]});
 await assert.rejects(createProviders(async()=>json({status:0})).sms(settings,'09121234567','123456'));
});
test('Zarinpal uses rial snapshots, binds authority, and accepts verified replay responses',async()=>{
 const calls=[];const providers=createProviders(async(url,init)=>{calls.push({url,body:JSON.parse(init.body)});return json(url.includes('request.json')?{data:{code:100,authority:'saved-authority'}}:{data:{code:101,ref_id:'123'}});});
 const payment={id:'payment',amount_rial:'16650000',authority:'saved-authority'},order={id:'order',customer_phone:'09121234567'};
 const start=await providers.start('zarinpal',settings,payment,order,'https://jaarmo.ir/callback');assert.match(start.url,/^https:\/\/payment.zarinpal.com\/pg\/StartPay\//);assert.equal(calls[0].body.amount,16650000);assert.equal(calls[0].body.currency,'IRR');
 assert.deepEqual(await providers.verify('zarinpal',settings,payment,{Authority:'saved-authority',Status:'OK'}),{paid:true,reference:'123'});
 await assert.rejects(providers.verify('zarinpal',settings,payment,{Authority:'different',Status:'OK'}));
 assert.deepEqual(await providers.verify('zarinpal',settings,payment,{Authority:'saved-authority',Status:'NOK'}),{paid:false});
});
test('Digipay UPG includes consumable basket details and verifies amount, provider and tracking code',async()=>{
 const calls=[];const payment={id:'payment-id',amount_rial:'16650000',authority:'ticket'},order={id:'order',customer_phone:'09121234567'};
 const providers=createProviders(async(url,init)=>{
  calls.push({url,body:typeof init.body==='string'?JSON.parse(init.body):init.body});
  if(url.endsWith('oauth/token'))return json({access_token:'token'});
  if(url.includes('tickets/'))return json({result:{status:0},ticket:'ticket',redirectUrl:'https://www.mydigipay.com/web-pay/tgs/ticket'});
  return json({result:{status:0},trackingCode:'123456789012345678901',providerId:'payment-id',amount:16650000});
 });
 const started=await providers.start('digipay',settings,payment,order,'https://jaarmo.ir/callback');assert.equal(started.authority,'ticket');assert.equal(calls[1].body.basketDetailsDto.items[0].productType,2);
 const callback={providerId:'payment-id',amount:'16650000',type:13,trackingCode:'123456789012345678901',result:'SUCCESS'};
 assert.equal((await providers.verify('digipay',settings,payment,callback)).paid,true);
 await assert.rejects(providers.verify('digipay',settings,payment,{...callback,amount:'1'}));
 await assert.rejects(providers.verify('digipay',settings,payment,{...callback,providerId:'other'}));
 await assert.rejects(providers.verify('digipay',settings,payment,{...callback,type:11}));
 const mismatch=createProviders(async url=>json(url.endsWith('oauth/token')?{access_token:'token'}:{result:{status:0},trackingCode:callback.trackingCode,providerId:'payment-id',amount:1}));
 await assert.rejects(mismatch.verify('digipay',settings,payment,callback));
});
