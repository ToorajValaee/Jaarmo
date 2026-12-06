import {AccountHeader,AccountFooter} from './account/AccountUi';
import {useEffect,useMemo,useState} from 'react';
import {Camera,Pause,Play,Home} from 'lucide-react';
import {getShared,subscribeShared} from '../services/sharedData';
import {createGalleryLayout,type GalleryPhoto} from '../services/galleryLayout';
import {useLanguage} from '../language/translations';
export type {GalleryPhoto} from '../services/galleryLayout';
export function CustomerGallery(){
 const {t,isRtl}=useLanguage();
 const [photos,setPhotos]=useState<GalleryPhoto[]>(()=>getShared<GalleryPhoto[]>('gallery')||[]),[rowCount,setRowCount]=useState(()=>getShared<{rows:number}>('gallerySettings')?.rows||5),[paused,setPaused]=useState(false);
 const [seed]=useState(()=>crypto.getRandomValues(new Uint32Array(1))[0]);
 const [viewport,setViewport]=useState(()=>({width:window.innerWidth,height:window.innerHeight}));
 useEffect(()=>subscribeShared(()=>{setPhotos(getShared<GalleryPhoto[]>('gallery')||[]);setRowCount(getShared<{rows:number}>('gallerySettings')?.rows||5);}),[]);
 useEffect(()=>{const resize=()=>setViewport({width:window.innerWidth,height:window.innerHeight});window.addEventListener('resize',resize);return()=>window.removeEventListener('resize',resize);},[]);
 const rows=useMemo(()=>createGalleryLayout(photos,rowCount,viewport.width,viewport.height,seed),[photos,rowCount,viewport.width,viewport.height,seed]);
 return <div dir={isRtl?'rtl':'ltr'} className="relative min-h-dvh overflow-x-clip bg-[#FBF8F1] text-[#173B28]">
  <AccountHeader active="gallery"/>
  <main>
  <h1 className="sr-only">{t('gallery.title')}</h1>
  {photos.length===0?<div className="flex min-h-dvh flex-col items-center justify-center px-6 text-center"><Camera className="mb-5 h-10 w-10 text-[#93A873]" strokeWidth={1}/><p className="text-sm leading-8 text-[#7D8D68]">{t('gallery.empty')}</p></div>:<div className={'gallery-wall space-y-3 '+(paused?'gallery-paused':'')} aria-label={t('gallery.nav')}>
   {rows.map((row,index)=><div key={index} className={'gallery-lane '+(index%2?'gallery-left':'gallery-right')} dir="ltr" data-sequence-length={row.sequenceLength}><div className="gallery-track" style={{animationDuration:`${row.duration}s`,animationDelay:`${row.delay}s`}}>{[0,1].map(copy=><div key={copy} className="gallery-group" aria-hidden={copy===1?true:undefined}>{row.tiles.map((tile,i)=><figure aria-hidden={copy===1||!tile.original?true:undefined} key={i} className="gallery-tile" style={{width:tile.width,height:row.height}}><img src={tile.photo.url} alt={copy===0&&tile.original?(tile.photo.caption||t('gallery.photo')):''} loading={copy===0?'eager':'lazy'} decoding="async" className="h-full w-full object-cover"/>{tile.photo.caption&&<figcaption dir={isRtl?'rtl':'ltr'} className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/65 to-transparent px-4 pb-4 pt-10 text-xs leading-6 text-white">{tile.photo.caption}</figcaption>}</figure>)}</div>)}</div></div>)}
  </div>}
  </main>
  <AccountFooter/>
  <nav className="fixed bottom-4 start-4 z-20 flex gap-2 rounded-full border border-white/70 bg-[#FBF8F1]/90 p-1.5 shadow-lg backdrop-blur-md"><a href="/" aria-label={t('portal.home')} title={t('portal.home')} className="rounded-full p-3 transition hover:bg-[#E8EEDC]"><Home className="h-4 w-4"/></a>{photos.length>0&&<button className="rounded-full p-3 transition hover:bg-[#E8EEDC]" onClick={()=>setPaused(!paused)} aria-pressed={paused} aria-label={t(paused?'gallery.play':'gallery.pause')} title={t(paused?'gallery.play':'gallery.pause')}>{paused?<Play className="h-4 w-4"/>:<Pause className="h-4 w-4"/>}</button>}</nav>
 </div>;
}
