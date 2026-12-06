import Decimal from 'decimal.js';
const fail=(code='provider_unavailable')=>{throw Object.assign(new Error(code),{status:502});};
export function toRial(amount,currency='IRT') {
  const result=new Decimal(amount).mul(currency==='IRT'?10:1);
  if(!result.isPositive()||!result.isInteger()||result.gt(Number.MAX_SAFE_INTEGER))throw Object.assign(new Error('invalid_payment_amount'),{status:400});
  return result.toFixed(0);
}
export function createProviders(fetcher=fetch) {
  const call=async(url,body,headers={},form=false)=>{
    let response,data;
    try {response=await fetcher(url,{method:'POST',headers:{Accept:'application/json',...(form?{}:{'Content-Type':'application/json'}),...headers},body:form?body:JSON.stringify(body),signal:AbortSignal.timeout(10000),redirect:'error'});data=await response.json();}catch{fail();}
    if(!response.ok)fail();return data;
  };
  const token=async s=>{
    const form=new FormData();form.set('username',s.digipayUsername);form.set('password',s.digipayPassword);form.set('grant_type','password');
    const data=await call('https://api.mydigipay.com/digipay/api/oauth/token',form,{Authorization:'Basic '+Buffer.from(s.digipayClientId+':'+s.digipayClientSecret).toString('base64')},true);
    if(!data.access_token)fail();return data.access_token;
  };
  const digicall=async(s,path,body)=>call('https://api.mydigipay.com/digipay/api/'+path,body,{Authorization:'Bearer '+await token(s),Agent:'WEB','Digipay-Version':'2026-11-26'});
  return {
    async sms(settings,phone,otp){const data=await call('https://api.sms.ir/v1/send/verify',{mobile:phone,templateId:settings.config.smsTemplateId,parameters:[{name:settings.config.smsParameter,value:otp}]},{'X-API-KEY':settings.secrets.smsApiKey});if(data.status!==1)fail('sms_delivery_failed');},
    async start(method,settings,payment,order,callbackUrl){
      if(method==='zarinpal'){
        const base=settings.config.zarinpalSandbox?'https://sandbox.zarinpal.com':'https://payment.zarinpal.com';
        const data=await call(base+'/pg/v4/payment/request.json',{merchant_id:settings.secrets.zarinpalMerchantId,amount:Number(payment.amount_rial),currency:'IRR',description:'Jaarmo '+order.id,callback_url:callbackUrl,metadata:{mobile:order.customer_phone,order_id:order.id}});
        if(data.data?.code!==100||typeof data.data.authority!=='string')fail();return {authority:data.data.authority,url:base+'/pg/StartPay/'+encodeURIComponent(data.data.authority)};
      }
      const data=await digicall(settings.secrets,'tickets/business?type=11',{amount:Number(payment.amount_rial),cellNumber:order.customer_phone,providerId:payment.id,callbackUrl,basketDetailsDto:{basketId:payment.id.replaceAll('-','').slice(0,30),items:[{productCode:order.id,brand:'Jaarmo',productType:2,count:1}]}});
      if(data.result?.status!==0||typeof data.ticket!=='string'||typeof data.redirectUrl!=='string')fail();
      const url=new URL(data.redirectUrl);if(url.protocol!=='https:'||!(url.hostname==='mydigipay.com'||url.hostname.endsWith('.mydigipay.com')))fail();
      return {authority:data.ticket,url:url.toString()};
    },
    async verify(method,settings,payment,callback){
      if(method==='zarinpal'){
        if(callback.Authority!==payment.authority)fail('invalid_callback');
        if(callback.Status!=='OK')return {paid:false};
        const base=settings.config.zarinpalSandbox?'https://sandbox.zarinpal.com':'https://payment.zarinpal.com';
        const data=await call(base+'/pg/v4/payment/verify.json',{merchant_id:settings.secrets.zarinpalMerchantId,amount:Number(payment.amount_rial),authority:payment.authority});
        if(![100,101].includes(data.data?.code)||!data.data.ref_id)return {paid:false};
        return {paid:true,reference:String(data.data.ref_id)};
      }
      if(callback.result==='FAILURE'||!callback.trackingCode)return {paid:false};
      const type=Number(callback.type);
      if(callback.providerId!==payment.id||!new Decimal(callback.amount||0).eq(payment.amount_rial)||![5,13].includes(type)||!/^\d{1,80}$/.test(String(callback.trackingCode)))fail('invalid_callback');
      const data=await digicall(settings.secrets,'purchases/verify?type='+type,{trackingCode:String(callback.trackingCode),providerId:payment.id});
      if(data.result?.status!==0||data.providerId!==payment.id||String(data.trackingCode)!==String(callback.trackingCode)||!new Decimal(data.amount||0).eq(payment.amount_rial))fail('verification_failed');
      return {paid:true,reference:String(data.trackingCode),type};
    },
    async deliver(settings,payment,order){
      const data=await digicall(settings.secrets,'purchases/deliver?type='+payment.gateway_type,{trackingCode:payment.reference,deliveryDate:Date.now(),invoiceNumber:order.id,products:[order.variant_interest||order.id]});
      if(data.result?.status!==0)fail('delivery_failed');
    }
  };
}
