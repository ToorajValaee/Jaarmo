import {FooterLanguageSelector,MobileMenu} from '../SiteNavigation';
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, Leaf, ShoppingBag, Sparkles } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { BrandLogo } from '../BrandLogo';
import { useLanguage } from '../../language/translations';
export const inputClass='w-full rounded-2xl border border-[#E5DDCF] bg-[#FCFAF6] px-4 py-3.5 text-sm text-[#173B28] outline-none transition focus:border-[#8CB84B] focus:ring-4 focus:ring-[#8CB84B]/10 disabled:opacity-60';
export const primaryClass='inline-flex items-center justify-center gap-2 rounded-full bg-[#173B28] px-6 py-3 text-sm font-bold text-white shadow-[0_6px_16px_-8px_#173B28] transition hover:bg-[#245037] disabled:opacity-45 disabled:cursor-not-allowed';
export const secondaryClass='inline-flex items-center justify-center gap-2 rounded-full border border-[#DED5C5] bg-white px-5 py-2.5 text-sm font-semibold text-[#173B28] transition hover:bg-[#F4F0E7] disabled:opacity-45';
export const cardClass='rounded-[24px] border border-[#E8E0D3] bg-white shadow-[0_8px_30px_-24px_rgba(23,59,40,0.2)]';
export function ForwardArrow({className='h-4 w-4'}:{className?:string}){const {isRtl}=useLanguage();const Icon=isRtl?ArrowLeft:ArrowRight;return <Icon className={className}/>;}
export function AccountHeader({active='account'}:{active?:'account'|'gallery'}){
 const {t}=useLanguage();
 return <header className="border-b border-[#E9E2D6] bg-[#FBF8F1]/95"><div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-8">
  <a href="/" aria-label="Jaarmo" className="shrink-0"><BrandLogo size="md"/></a>
  <nav className="hidden items-center gap-8 text-sm font-semibold text-[#6B7366] md:flex"><a className="hover:text-[#173B28]" href="/">{t('portal.home')}</a><a className="hover:text-[#173B28]" href="/#showroom">{t('portal.showroom')}</a><a className="hover:text-[#173B28]" href="/gallery">{t('gallery.nav')}</a><a href="/account" aria-current={active==='account'?'page':undefined} className="text-[#173B28]">{t('account.title')}</a></nav>
  <div className="flex items-center gap-2 sm:gap-4"><a href="/build" className="inline-flex items-center gap-2 rounded-full bg-[#173B28] px-4 py-2.5 text-xs font-bold text-white"><ShoppingBag className="h-3.5 w-3.5"/>{t('account.shop')}</a><MobileMenu/></div>
 </div></header>;
}
export function AccountFooter(){const {t}=useLanguage();return <footer className="mx-auto hidden w-full max-w-7xl flex-wrap items-center justify-between gap-3 border-t border-[#E7DFD0] px-4 py-6 text-xs text-[#8A8678] sm:flex sm:px-8"><span>JAARMO · {t('portal.brandLine')}</span><span className="flex items-center gap-1.5"><Leaf className="h-3.5 w-3.5 text-[#8CB84B]"/>{t('portal.footer')}</span><FooterLanguageSelector/></footer>;}
export function Eyebrow({children}:{children:React.ReactNode}){return <span className="inline-flex items-center gap-2 text-[11px] font-bold tracking-wide text-[#6C8454]"><span className="h-1.5 w-1.5 rounded-full bg-[#8CB84B]"/>{children}</span>;}
export function StatusBadge({status,kind='payment'}:{status:string;kind?:'payment'|'fulfillment'}){
 const {t}=useLanguage();const colors=status==='paid'||status==='delivered'?'bg-[#EDF5E8] text-[#426435]':status==='rejected'||status==='failed'||status==='cancelled'?'bg-[#FCF0EB] text-[#A46A52]':status==='review'||status==='preparing'?'bg-[#FBF2DE] text-[#95713A]':'bg-[#F1F3EC] text-[#66765B]';
 return <span className={'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold '+colors}>{['paid','delivered'].includes(status)?<Check className="h-3 w-3"/>:<span className="h-1 w-1 rounded-full bg-current"/>}{t(kind+'.'+status)}</span>;
}
export function EmptyState({icon:Icon=ShoppingBag,title,description,action}:{icon?:LucideIcon;title:string;description:string;action?:React.ReactNode}){return <div className="flex flex-col items-center px-5 py-14 text-center"><span className="mb-5 flex h-16 w-16 items-center justify-center rounded-[22px] bg-[#F1F4E9] text-[#728A58]"><Icon className="h-7 w-7" strokeWidth={1.4}/></span><h3 className="text-lg font-bold text-[#173B28]">{title}</h3><p className="mt-2 max-w-sm text-sm leading-7 text-[#8A8678]">{description}</p>{action&&<div className="mt-6">{action}</div>}</div>;}
export function PortalNotice({children,error=false}:{children:React.ReactNode;error?:boolean}){return <p role={error?'alert':'status'} className={'rounded-2xl border px-4 py-3 text-sm leading-6 '+(error?'border-[#EED7CD] bg-[#FCF2ED] text-[#9B5D47]':'border-[#DDE7D1] bg-[#F2F6EB] text-[#557143]')}>{children}</p>;}
export function SectionTitle({title,description,action}:{title:string;description?:string;action?:React.ReactNode}){return <div className="flex flex-wrap items-center justify-between gap-4"><div><h2 className="text-xl font-bold text-[#173B28] sm:text-2xl">{title}</h2>{description&&<p className="mt-2 text-sm leading-6 text-[#8A8678]">{description}</p>}</div>{action}</div>;}
export function SmallSparkle(){return <Sparkles className="h-4 w-4 text-[#A88444]"/>;}
export function ExternalIcon(){return <ArrowUpRight className="h-4 w-4"/>;}
