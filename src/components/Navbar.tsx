import React from 'react';
import {BrandLogo} from './BrandLogo';
import {Sparkles} from 'lucide-react';
import {useLanguage} from '../language/translations';
import {MobileMenu} from './SiteNavigation';
interface NavbarProps {onAdminClick?:()=>void;onBuildClick?:()=>void}
export const Navbar:React.FC<NavbarProps>=({onBuildClick})=>{
 const {t}=useLanguage();
 return <header className="fixed inset-x-0 top-0 z-40 flex h-14 items-center border-b border-[#EDE7DB] bg-[#FBF8F1]/95 backdrop-blur-md sm:h-16"><div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-3 px-3 sm:px-8 lg:px-12"><a href="#hero" aria-label="Jaarmo" className="shrink-0"><BrandLogo size="md" showText={false}/></a><nav className="hidden items-center gap-1 rounded-full border border-[#E5DDCF] bg-[#F3ECE0] p-1 text-xs md:flex">{[['#hero','site.navHouse'],['#showroom','site.navShowroom'],['/gallery','gallery.nav'],['/account','account.title'],['#contact','site.navContact']].map(([href,key])=><a key={href} href={href} className="rounded-full px-3 py-1.5 font-medium text-[#173B28] transition hover:bg-white">{t(key)}</a>)}</nav><div className="flex items-center gap-2"><a href="/build" onClick={e=>{if(onBuildClick){e.preventDefault();onBuildClick();}}} className="inline-flex items-center gap-1.5 rounded-full bg-[#173B28] px-3.5 py-2 text-xs font-semibold text-white sm:px-5"><Sparkles className="h-3.5 w-3.5 text-[#8CB84B]"/>{t('site.shopAndBuild')}</a><MobileMenu/></div></div></header>;
};
