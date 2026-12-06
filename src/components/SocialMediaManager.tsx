import { useState } from 'react';
import { getShared, saveShared } from '../services/sharedData';
import { useLanguage } from '../language/translations';
const platforms = ['instagram','telegram','whatsapp','linkedin','x'] as const;
export function SocialMediaManager() {
  const {t}=useLanguage();
  const [links,setLinks]=useState<Record<string,string>>(()=>getShared('socials') || {});
  const [pending,setPending]=useState(false);
  const [message,setMessage]=useState('');
  return <form className="space-y-3 pb-6 border-b" onSubmit={async e=>{
    e.preventDefault();setPending(true);setMessage('');
    try {await saveShared('socials',Object.fromEntries(platforms.map(key=>[key,(links[key] || '').trim()])));setMessage(t('socials.saved'));}
    catch {setMessage(t('storage.saveFailed'));} finally {setPending(false);}
  }}>
    <h2 className="text-xl font-bold">{t('socials.title')}</h2>
    <p>{t('socials.description')}</p>
    {platforms.map(key=><label key={key} className="block capitalize">{key}<input type="url" pattern="https://.*" dir="ltr" placeholder="https://" value={links[key] || ''} onChange={e=>setLinks({...links,[key]:e.target.value})} className="block w-full p-2 border rounded-lg" /></label>)}
    <button disabled={pending} className="px-4 py-2 rounded-xl bg-[#173B28] text-white disabled:opacity-40">{t('socials.save')}</button>
    {message && <p role="status">{message}</p>}
  </form>;
}
