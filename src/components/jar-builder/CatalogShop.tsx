import {CheckoutFlow} from '../account/CheckoutFlow';
import { useEffect, useRef, useState } from 'react';
import {ChevronLeft,ChevronRight} from 'lucide-react';
import { CatalogManager } from '../../services/catalogManager';
import { localizeRecord } from '../../language/catalog';
import { useLanguage } from '../../language/translations';
import { ProductImage } from '../ProductImage';
import type { LeadSubmission, ProductVariant } from '../../types';

export function CatalogShop({onOrderSaved,onSelectMix,onSelectProduct,mixSelected=false}: {onOrderSaved?: (lead: LeadSubmission) => void; onSelectMix?: () => void; onSelectProduct?: () => void; mixSelected?: boolean}) {
  const {t,lang,isRtl,formatNumber}=useLanguage();
  const [stored,setStored]=useState<ProductVariant[]>(()=>CatalogManager.getProducts());
  const [selected,setSelected]=useState('');
  const [gallerySelection,setGallerySelection]=useState<Record<string,number>>({});
  const track=useRef<HTMLDivElement>(null);
  const [active,setActive]=useState(0);
  const scrollTo=(index:number)=>track.current?.children[index]?.scrollIntoView({behavior:'smooth',inline:'center',block:'nearest'});
  const updateActive=()=>{const container=track.current;if(!container)return;const rect=container.getBoundingClientRect(),center=rect.left+rect.width/2;let closest=0,distance=Infinity;Array.from(container.children).forEach((child,index)=>{const box=child.getBoundingClientRect(),delta=Math.abs(box.left+box.width/2-center);if(delta<distance){closest=index;distance=delta;}});setActive(closest);};
  const [orderId,setOrderId]=useState(()=>`JM-${crypto.randomUUID()}`);
  useEffect(()=>{const sync=()=>setStored(CatalogManager.getProducts());sync();return CatalogManager.subscribe(sync);},[]);
  const products=stored.map(product=>localizeRecord(product,lang));
  const product=products.find(product=>product.id===selected);
  const available=(product: ProductVariant)=>Number.isFinite(product.price) && (product.price || 0)>0;

  return <section className="bg-white rounded-2xl p-4 sm:p-6 border border-[#E3D9C8] space-y-4">
    <h2 className="font-bold text-xl text-[#173B28]">{t('shop.title')}</h2>
    <p className="text-sm text-[#7A6D5C]">{t('shop.description')}</p>

    <p className="text-[11px] text-[#879675] sm:hidden">{t('shop.swipe')}</p>
    <div ref={track} onScroll={updateActive} aria-label={t('shop.title')} className="product-carousel flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain pb-3 sm:grid sm:grid-cols-2 sm:overflow-visible sm:pb-0 lg:grid-cols-4">{products.map(item=>{const images=[item.imageUrl,...(item.galleryImages||[])].filter((url):url is string=>Boolean(url));const imageIndex=gallerySelection[item.id]||0;return <article key={item.id} className="w-[88%] min-w-0 flex-none snap-center space-y-3 rounded-xl bg-[#FAF7F2] p-3 sm:w-auto">
      <div className="h-48"><ProductImage key={item.id+images[imageIndex]} product={{...item,imageUrl:images[imageIndex]||item.imageUrl}}/></div>
      {images.length>1&&<div className="flex gap-2 overflow-x-auto pb-1">{images.map((image,index)=><button type="button" key={image+index} onClick={()=>setGallerySelection(current=>({...current,[item.id]:index}))} aria-label={`Show product image ${index+1}`} aria-pressed={imageIndex===index} className={'h-12 w-12 shrink-0 overflow-hidden rounded-lg border-2 '+(imageIndex===index?'border-[#173B28]':'border-transparent')}><img src={image} alt="" className="h-full w-full object-cover"/></button>)}</div>}
      <h3 className="font-bold text-[#173B28]">{item.name}</h3>
      {!!item.tags?.length&&<div className="flex flex-wrap gap-1.5">{item.tags.map(tag=><span key={tag} className="rounded-full bg-[#EBF3E8] px-2.5 py-1 text-[10px] font-semibold text-[#375A34]">{tag}</span>)}</div>}
      {item.description && <p className="text-sm">{item.description}</p>}
      {!!item.ingredients?.length && <p className="text-xs text-[#4B5E52]">{item.ingredients.join(' · ')}</p>}
      {item.weight && <p className="text-xs">{item.weight}</p>}
      <p className="font-bold">{available(item)?`${formatNumber(item.price!)} ${t('site.toman')}`:t('shop.unavailable')}</p>
      <button disabled={!available(item)} onClick={()=>{onSelectProduct?.();setSelected(item.id);setOrderId(`JM-${crypto.randomUUID()}`);}} className="px-4 py-2 rounded-xl bg-[#173B28] text-white disabled:opacity-40">{t('shop.buy')}</button>
    </article>;})}
      <article className={`w-[88%] min-w-0 flex-none snap-center space-y-3 p-3 rounded-xl bg-[#FAF7F2] sm:w-auto ${mixSelected?'ring-2 ring-[#173B28]':''}`}>
        <img src="/images/jaarmo-mix.png" alt={t('shop.mix')} className="h-48 w-full object-contain" />
        <h3 className="font-bold text-[#173B28]">{t('shop.mix')}</h3>
        <p className="text-sm">{t('shop.mixDescription')}</p>
        <button type="button" onClick={()=>{setSelected('');onSelectMix?.();}} aria-pressed={mixSelected} className="px-4 py-2 rounded-xl bg-[#173B28] text-white">{t('shop.customize')}</button>
      </article>
    </div>
    <div className="flex items-center justify-center gap-4 sm:hidden"><button type="button" aria-label={t('shop.previous')} disabled={active===0} onClick={()=>scrollTo(active-1)} className="rounded-full border border-[#DDD5C5] p-2 text-[#173B28] disabled:opacity-25">{isRtl?<ChevronRight className="h-4 w-4"/>:<ChevronLeft className="h-4 w-4"/>}</button><div className="flex gap-2">{[...products.map(item=>item.name),t('shop.mix')].map((name,index)=><button type="button" key={index} aria-label={name} aria-current={active===index?'true':undefined} onClick={()=>scrollTo(index)} className={'h-2 rounded-full transition-all '+(active===index?'w-5 bg-[#173B28]':'w-2 bg-[#D8DEC9]')}/>)}</div><button type="button" aria-label={t('shop.next')} disabled={active===products.length} onClick={()=>scrollTo(active+1)} className="rounded-full border border-[#DDD5C5] p-2 text-[#173B28] disabled:opacity-25">{isRtl?<ChevronLeft className="h-4 w-4"/>:<ChevronRight className="h-4 w-4"/>}</button></div>
    {product && <CheckoutFlow key={orderId} showLabelStep draft={{id:orderId,productId:product.id,orderType:'prefilled_jar',fullName:'',mobile:'',countryCode:'',variantInterest:product.name,totalPrice:product.price,inquiryType:'vip_reserve',status:'new',createdAt:new Date().toISOString()}} onClose={()=>setSelected('')} onOrderSaved={saved=>{onOrderSaved?.(saved);}}/>}
  </section>;
}

