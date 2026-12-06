import {useEffect,useId,useRef,useState} from 'react';
import {Menu,X,Languages} from 'lucide-react';
import {useLanguage} from '../language/translations';
export function FooterLanguageSelector(){
 const {t,lang,setLang,availableLanguages}=useLanguage(),id=useId();
 return <label htmlFor={id} className="inline-flex items-center gap-2 rounded-full border border-[#DED5C5] bg-[#FBF8F1] px-3 py-2 text-xs text-[#68745C]"><Languages className="h-4 w-4"/><span className="sr-only">{t('portal.language')}</span><select id={id} value={lang} onChange={e=>setLang(e.target.value as typeof lang)} className="max-w-28 bg-transparent text-xs outline-none">{availableLanguages.map(language=><option key={language.code} value={language.code}>{language.nativeName}</option>)}</select></label>;
}
export function MobileMenu(){
 const {t}=useLanguage(),[open,setOpen]=useState(false),id=useId(),root=useRef<HTMLDivElement>(null),button=useRef<HTMLButtonElement>(null);
 useEffect(()=>{const outside=(e:PointerEvent)=>{if(!root.current?.contains(e.target as Node))setOpen(false);};const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){setOpen(false);button.current?.focus();}};if(open){document.addEventListener('pointerdown',outside);document.addEventListener('keydown',key);}return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',key);};},[open]);
 const links=[['/','portal.home'],['/#showroom','site.navShowroom'],['/build','site.navBuildYours'],['/gallery','gallery.nav'],['/account','account.title'],['/#contact','site.navContact']];
 return <div ref={root} className="relative shrink-0 md:hidden"><button ref={button} type="button" aria-label={t(open?'nav.close':'nav.menu')} aria-expanded={open} aria-controls={id} onClick={()=>setOpen(!open)} className="flex h-10 w-10 items-center justify-center rounded-full border border-[#DDD5C5] bg-[#FBF8F1]/95 text-[#173B28] shadow-sm">{open?<X className="h-5 w-5"/>:<Menu className="h-5 w-5"/>}</button>{open&&<nav id={id} aria-label={t('nav.menu')} className="absolute end-0 top-full z-50 mt-3 w-64 max-w-[85vw] overflow-hidden rounded-2xl border border-[#E5DDCF] bg-[#FBF8F1] p-2 shadow-xl">{links.map(([href,key])=><a href={href} key={href} onClick={()=>setOpen(false)} className="block rounded-xl px-4 py-3 text-sm font-semibold text-[#173B28] hover:bg-[#EAF0DE]">{t(key)}</a>)}</nav>}</div>;
}
