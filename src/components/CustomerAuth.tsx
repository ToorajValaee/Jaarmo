import { createContext, useContext, useEffect, useState } from 'react';
import { ArrowLeft, KeyRound, Phone, ShieldCheck } from 'lucide-react';
import { api } from '../services/sharedData';
import { useLanguage } from '../language/translations';
import { ForwardArrow, PortalNotice, inputClass, primaryClass } from './account/AccountUi';
export interface Customer {id:string;phone:string;full_name:string}
const CustomerContext=createContext<{customer:Customer|null;loading:boolean;refresh:()=>Promise<void>}>({customer:null,loading:false,refresh:async()=>{}});
export const useCustomer=()=>useContext(CustomerContext);
export function CustomerProvider({children}:{children:React.ReactNode}){
 const [customer,setCustomer]=useState<Customer|null>(null),[loading,setLoading]=useState(true);
 const refresh=async()=>{try{setCustomer((await api<{customer:Customer}>('/api/customer/session')).customer);}catch{setCustomer(null);}finally{setLoading(false);}};
 useEffect(()=>{void refresh();},[]);
 return <CustomerContext.Provider value={{customer,loading,refresh}}>{children}</CustomerContext.Provider>;
}
const toDigits=(value:string)=>value.replace(/[۰-۹]/g,n=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(n))).replace(/[٠-٩]/g,n=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(n)));
export function CustomerLogin(){
 const {t,isRtl}=useLanguage(),{refresh}=useCustomer();
 const [phone,setPhone]=useState(''),[code,setCode]=useState(''),[challenge,setChallenge]=useState(''),[pending,setPending]=useState(false),[error,setError]=useState(''),[cooldown,setCooldown]=useState(0);
 useEffect(()=>{if(!cooldown)return;const timer=window.setTimeout(()=>setCooldown(c=>c-1),1000);return()=>window.clearTimeout(timer);},[cooldown]);
 const request=async()=>{
  setPending(true);setError('');
  try{const result=await api<{challengeId:string;retryAfter:number}>('/api/customer/otp/request',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({phone})});setChallenge(result.challengeId);setCode('');setCooldown(result.retryAfter);}
  catch(e){setError(t((e as {status?:number}).status===429?'account.rateLimit':'account.smsFailed'));}finally{setPending(false);}
 };
 return <form className="mx-auto w-full max-w-md" onSubmit={async e=>{
  e.preventDefault();if(!challenge){await request();return;}setPending(true);setError('');
  try{await api('/api/customer/otp/verify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({phone,code,challengeId:challenge})});await refresh();}
  catch{setError(t('account.invalidCode'));}finally{setPending(false);}
 }}>
  <div className="mb-7 flex h-14 w-14 items-center justify-center rounded-[20px] border border-[#E3EAD6] bg-[#F1F5E8] text-[#5C7A42]">{challenge?<KeyRound className="h-6 w-6" strokeWidth={1.5}/>:<Phone className="h-6 w-6" strokeWidth={1.5}/>}</div>
  <p className="mb-2 text-[11px] font-bold tracking-wider text-[#8B927F]">JAARMO · {t('portal.yourSpace')}</p>
  <h2 className="text-2xl font-bold tracking-tight text-[#173B28] sm:text-3xl">{t(challenge?'portal.enterCode':'portal.welcomeBack')}</h2>
  <p className="mt-3 text-sm leading-7 text-[#8A8678]">{challenge?t('portal.codeSent',{phone}):t('portal.loginDescription')}</p>
  <div className="mt-8 space-y-5">
   {!challenge?<label className="block text-sm font-semibold text-[#5E6655]">{t('account.phone')}<div className="relative mt-2"><input required type="tel" dir="ltr" inputMode="tel" autoComplete="tel" value={phone} onChange={e=>setPhone(toDigits(e.target.value))} placeholder="0912 000 0000" className={inputClass+' ps-12 text-base tracking-wider'}/><Phone className="pointer-events-none absolute start-4 top-4 h-4 w-4 text-[#A3AA95]"/></div></label>:<>
    <div className="flex items-center justify-between gap-2 rounded-2xl bg-[#F8F6F0] px-4 py-3"><span dir="ltr" className="text-sm font-semibold text-[#173B28]">{phone}</span><button type="button" disabled={pending} className="text-xs font-semibold text-[#718354]" onClick={()=>{setChallenge('');setCode('');setError('');}}>{t('account.changePhone')}</button></div>
    <label className="block text-sm font-semibold text-[#5E6655]">{t('account.code')}<input autoFocus required inputMode="numeric" dir="ltr" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={e=>setCode(toDigits(e.target.value).replace(/\D/g,''))} placeholder="— — — — — —" className={inputClass+' mt-2 text-center text-2xl tracking-[0.5em] tabular-nums'}/></label>
   </>}
   {error&&<PortalNotice error>{error}</PortalNotice>}
   <button disabled={pending} className={primaryClass+' w-full py-4'}>{t(pending?'account.working':challenge?'portal.signIn':'portal.continue')}<ForwardArrow/></button>
   {challenge&&<p className="text-center text-xs text-[#8A8678]">{t('portal.noCode')} <button type="button" className="font-bold text-[#587443] disabled:text-[#A5AA9C]" disabled={pending||cooldown>0} onClick={()=>void request()}>{t('account.resend')} {cooldown>0?`(${cooldown})`:''}</button></p>}
  </div>
  <div className="mt-8 flex items-start gap-2.5 border-t border-[#EDE7DA] pt-5 text-xs leading-6 text-[#979B8C]"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#8A9A70]"/><p>{t('portal.loginPrivacy')}</p></div>
  {challenge&&<button type="button" onClick={()=>{setChallenge('');setCode('');}} className="mt-4 flex items-center gap-2 text-xs text-[#8A8678]"><ArrowLeft className={'h-3 w-3 '+(isRtl?'rotate-180':'')}/>{t('portal.back')}</button>}
 </form>;
}
