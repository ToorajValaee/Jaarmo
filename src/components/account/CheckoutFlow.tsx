import {useEffect, useRef, useState} from 'react';
import {Check, MapPin, Package, Truck, X} from 'lucide-react';
import {useCustomer, CustomerLogin} from '../CustomerAuth';
import {useLanguage} from '../../language/translations';
import {api, createLead} from '../../services/sharedData';
import type {LeadSubmission} from '../../types';
import {AddressManager, formatAddress, type SavedAddress} from './AddressManager';
import {OrderPayments} from './OrderPayments';
import {PortalNotice, primaryClass, secondaryClass} from './AccountUi';

// A single checkout for ready-made products and custom mixes. Account identity,
// address snapshots, product prices and delivery rules are verified by the API.
export function CheckoutFlow({draft,onClose,onOrderSaved}:{draft:LeadSubmission;onClose:()=>void;onOrderSaved?:(order:LeadSubmission)=>void}){
 const {customer}=useCustomer(),{t,formatNumber}=useLanguage();
 const [addresses,setAddresses]=useState<SavedAddress[]>([]),[selected,setSelected]=useState(''),[loaded,setLoaded]=useState(false),[loadError,setLoadError]=useState(false),[pending,setPending]=useState(false),[error,setError]=useState(''),[stage,setStage]=useState<'address'|'payment'>('address'),[order,setOrder]=useState<LeadSubmission|null>(null);
 const closeButton=useRef<HTMLButtonElement>(null);
 const address=addresses.find(a=>a.id===selected);
 const courier=address&&['تهران','tehran'].includes(address.city.trim().replace(/ي/g,'ی').replace(/ك/g,'ک').toLowerCase());
 const update=(rows:SavedAddress[])=>{setAddresses(rows);setSelected(previous=>rows.some(a=>a.id===previous)?previous:(rows.find(a=>a.is_default)||rows[0])?.id||'');};
 const load=async()=>{setLoadError(false);setLoaded(false);try{update(await api<SavedAddress[]>('/api/customer/addresses'));}catch{setLoadError(true);}finally{setLoaded(true);}};
 useEffect(()=>{setOrder(null);setStage('address');setAddresses([]);setSelected('');if(customer)void load();},[customer?.id]);
 useEffect(()=>{const old=document.body.style.overflow;document.body.style.overflow='hidden';const previous=document.activeElement as HTMLElement|null;closeButton.current?.focus();return()=>{document.body.style.overflow=old;previous?.focus();};},[]);
 const submit=async()=>{
  if(!address||pending)return;setPending(true);setError('');
  try{const saved=await createLead({...draft,fullName:address.recipient_name,mobile:customer!.phone,addressId:address.id,addressRevision:address.revision});setOrder(saved);onOrderSaved?.(saved);return saved.id;}catch{setError(t('checkout.error'));}finally{setPending(false);}
 };
 const steps=['checkout.product','checkout.address','checkout.payment'];
 return <div className="fixed inset-0 z-50 flex items-stretch justify-center bg-[#173B28]/40 backdrop-blur-sm sm:items-center sm:p-5" onKeyDown={e=>{if(e.key==='Escape'&&!pending)onClose();if(e.key==='Tab'){const nodes=e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input:not(:disabled),select,textarea');const first=nodes[0],last=nodes[nodes.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}}}>
 <section role="dialog" aria-modal="true" aria-labelledby="checkout-title" className="flex h-[100dvh] max-h-[100dvh] w-full max-w-3xl flex-col overflow-hidden rounded-none bg-[#FBF8F1] shadow-xl sm:h-auto sm:max-h-[94dvh] sm:overflow-y-auto sm:rounded-[28px] sm:p-8">
   <div className="mb-3 flex shrink-0 items-center justify-between px-5 pt-4 sm:mb-6 sm:px-0 sm:pt-0"><div><p className="mb-1 text-[10px] tracking-[.2em] text-[#8C9C77]">JAARMO</p><h2 id="checkout-title" className="text-xl font-bold text-[#173B28]">{t('checkout.title')}</h2></div><button ref={closeButton} disabled={pending} onClick={onClose} className={secondaryClass+' !p-2.5'} aria-label={t('builder.cancel')}><X className="h-4 w-4"/></button></div>
   <ol className="mb-3 grid shrink-0 grid-cols-3 gap-2 px-5 text-[11px] sm:mb-6 sm:px-0">{steps.map((step,i)=><li key={step} aria-current={i===(stage==='address'?1:2)?'step':undefined} className={'flex items-center justify-center gap-2 rounded-xl px-2 py-3 '+(i===(stage==='address'?1:2)?'bg-[#173B28] text-white':'bg-[#EEF1E5] text-[#78886B]')}><span>{i===0?<Check className="h-3 w-3"/>:formatNumber(i+1)}</span>{t(step)}</li>)}</ol>
   <div className="mb-3 flex shrink-0 items-center gap-3 px-5 sm:mb-6 sm:px-0"><div className="flex w-full items-center gap-3 rounded-2xl border border-[#E5DDCF] bg-white p-3 sm:p-4"><Package className="h-5 w-5 shrink-0 text-[#8AA36A]"/><div className="min-w-0 flex-1"><p className="text-sm font-bold text-[#173B28]">{draft.variantInterest}</p>{draft.jarName&&draft.jarName!==draft.variantInterest&&<p className="mt-1 text-xs text-[#8A8678]">{draft.jarName}</p>}{!!draft.totalGrams&&<p className="mt-1 text-xs text-[#8A8678]">{formatNumber(draft.totalGrams)} {t('checkout.grams')}</p>}</div><p className="shrink-0 text-sm font-bold text-[#173B28]">{formatNumber(order?.totalPrice??draft.totalPrice??0)} <span className="text-[10px] font-normal">{t('site.toman')}</span></p></div></div>
   {!customer?<div className="min-h-0 flex-1 overflow-y-auto px-5 pb-6 sm:flex-none sm:overflow-visible sm:px-0"><div className="mx-auto max-w-md"><p className="mb-4 text-sm text-[#718164]">{t('checkout.login')}</p><CustomerLogin/></div></div>:stage==='address'?<>
   <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-28 pt-2 sm:flex-none sm:overflow-visible sm:px-0 sm:pb-0 sm:pt-0">
    <div className="space-y-5">
    <div><h3 className="font-bold text-[#173B28]">{t('checkout.choose')}</h3><p className="mt-2 text-xs leading-6 text-[#8A8678]">{t('checkout.addressHelp')}</p></div>
    {!loaded?<p role="status" className="text-sm">{t('checkout.loading')}</p>:loadError?<PortalNotice error>{t('checkout.loadFailed')} <button className="underline" onClick={()=>void load()}>{t('checkout.retry')}</button></PortalNotice>:<>
     {!!addresses.length&&<fieldset className="grid gap-3 sm:grid-cols-2"><legend className="sr-only">{t('checkout.choose')}</legend>{addresses.map(item=><label key={item.id} className={'cursor-pointer rounded-2xl border bg-white p-4 text-xs leading-6 '+(selected===item.id?'border-[#8CA96B] ring-1 ring-[#8CA96B]':'border-[#E5DDCF]')}><span className="flex items-center gap-2 font-bold text-[#173B28]"><input type="radio" name="checkout-address" value={item.id} checked={selected===item.id} onChange={()=>setSelected(item.id)} className="accent-[#173B28]"/>{item.label}{item.is_default&&<span className="ms-auto text-[10px] font-normal text-[#83956E]">{t('address.default')}</span>}</span><span className="mt-2 block whitespace-pre-line text-[#7C8571]">{formatAddress(item,t)}</span></label>)}</fieldset>}
     <AddressManager compact addresses={addresses} onUpdated={rows=>{const added=rows.find(row=>!addresses.some(existing=>existing.id===row.id));update(rows);if(added)setSelected(added.id);}}/>
    </>}
    {address&&<div className="flex gap-3 rounded-2xl bg-[#EEF4E4] p-4 text-[#60794A]"><Truck className="h-5 w-5 shrink-0"/><div><p className="text-sm font-bold">{t(courier?'checkout.courier':'checkout.post')}</p><p className="mt-1 text-xs leading-6">{t('checkout.postpaid')}</p></div></div>}
    </div>
   </div>
   <div className="fixed inset-x-0 bottom-0 z-[60] border-t border-[#E5DDCF] bg-[#FBF8F1]/95 px-5 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] shadow-[0_-10px_30px_-22px_rgba(23,59,40,.45)] sm:static sm:z-auto sm:mt-5 sm:bg-transparent sm:px-0 sm:pb-0 sm:pt-5 sm:shadow-none"><div className="flex gap-3"><button className={secondaryClass+' flex-1 sm:flex-none'} onClick={onClose}>{t('checkout.back')}</button><button disabled={!address||!loaded||loadError} className={primaryClass+' flex-1 sm:flex-none'} onClick={()=>setStage('payment')}>{t('checkout.continue')}</button></div></div>
   </>:<div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-28 pt-3 sm:flex-none sm:overflow-visible sm:px-0 sm:pb-0 sm:pt-0"><div className="space-y-5">
    <h3 className="font-bold text-[#173B28]">{t('checkout.review')}</h3>
    <div className="rounded-2xl border border-[#E5DDCF] bg-white p-4 text-xs leading-6"><div className="mb-2 flex items-center justify-between"><span className="flex items-center gap-2 font-bold text-[#173B28]"><MapPin className="h-4 w-4"/>{t('checkout.address')}</span>{!order&&<button disabled={pending} className="text-[#78925C] underline" onClick={()=>setStage('address')}>{t('checkout.edit')}</button>}</div><p className="whitespace-pre-line text-[#7C8571]">{order?.shippingAddress||(address&&formatAddress(address,t))}</p>{!order&&<p className="mt-3 font-bold text-[#60794A]">{t(courier?'checkout.courier':'checkout.post')}</p>}<p className="mt-2 text-[#879578]">{t('checkout.postpaid')}</p></div>
    <div className="rounded-2xl bg-[#EEF4E4] p-4"><p className="text-xs text-[#70865A]">{t('checkout.total')}</p><p className="mt-2 text-xl font-bold text-[#173B28]">{formatNumber(order?.totalPrice??draft.totalPrice??0)} <span className="text-xs font-normal">{t('site.toman')}</span></p><p className="mt-2 text-xs text-[#879578]">{t('checkout.postpaidShort')}</p></div>
    {error&&<PortalNotice error>{error}</PortalNotice>}
    <OrderPayments orderId={order?.id} onPrepareOrder={submit} preparing={pending}/>
    {order&&<div className="flex flex-wrap justify-between gap-3 border-t border-[#E5DDCF] pt-4 text-xs text-[#839172]"><a className="underline" href="/account/orders">{t('account.orders')}</a><bdi className="break-all" dir="ltr">{order.id}</bdi></div>}
   </div></div>}
  </section>
 </div>;
}
