import { SocialMediaManager } from './SocialMediaManager';
import { useEffect, useState } from 'react';
import { getShared, saveShared, subscribeShared, uploadImage } from '../services/sharedData';
import { useLanguage } from '../language/translations';
import { BrandLogo } from './BrandLogo';

type BackgroundFit = 'cover' | 'contain' | 'stretch' | 'tile' | 'zoom';
type Appearance = { heroBackgroundUrl: string; heroMobileBackgroundUrl: string; heroBackgroundOpacity: number; heroBackgroundFit: BackgroundFit; heroTextEnabled: boolean; logoUrl: string };
const defaultOpacity = 65;
const read = (): Appearance => {
  const saved = getShared<Partial<Appearance>>('appearance') || {};
  return {
    heroBackgroundUrl: saved.heroBackgroundUrl || '',
    heroMobileBackgroundUrl: saved.heroMobileBackgroundUrl || '',
    heroBackgroundOpacity: Number.isFinite(saved.heroBackgroundOpacity) ? Math.max(0, Math.min(100, saved.heroBackgroundOpacity!)) : defaultOpacity,
    heroBackgroundFit: saved.heroBackgroundFit || 'cover',
    heroTextEnabled: saved.heroTextEnabled !== false,
    logoUrl: saved.logoUrl || '',
  };
};

export function AppearanceManager() {
  const { t } = useLanguage();
  const [appearance, setAppearance] = useState(read);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => subscribeShared(() => setAppearance(read())), []);

  const save = async (patch: Partial<Appearance>) => {
    setPending(true); setMessage('');
    try {
      const next = { ...read(), ...patch };
      await saveShared('appearance', next);
      setAppearance(next);
      setMessage(t('appearance.saved'));
    } catch { setMessage(t('storage.saveFailed')); }
    finally { setPending(false); }
  };
  const upload = async (file: File | undefined, field: 'logoUrl' | 'heroBackgroundUrl' | 'heroMobileBackgroundUrl') => {
    if (!file) return;
    setPending(true); setMessage('');
    try {
      const next = { ...read(), [field]: await uploadImage(file) };
      await saveShared('appearance', next);
      setAppearance(next);
      setMessage(t('appearance.saved'));
    } catch { setMessage(t('storage.uploadFailed')); }
    finally { setPending(false); }
  };

  return <section className="bg-white rounded-2xl p-5 sm:p-6 space-y-5 text-sm">
    <SocialMediaManager />
    <h2 className="text-lg font-bold">{t('appearance.title')}</h2>
    <p className="text-xs leading-6">{t('appearance.description')}</p>

    <div className="rounded-xl border border-[#E3D9C8] p-4 space-y-3">
      <h3 className="font-bold">{t('appearance.logo')}</h3>
      <div className="flex min-h-20 items-center justify-center rounded-lg bg-[#FAF7F2] p-3">
        {appearance.logoUrl ? <img src={appearance.logoUrl} alt={t('appearance.logo')} className="max-h-16 max-w-full object-contain" /> : <BrandLogo size="md" />}
      </div>
      <label className="block text-xs">{t('appearance.uploadLogo')}
        <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" disabled={pending} onChange={e => { void upload(e.target.files?.[0], 'logoUrl'); e.target.value = ''; }} className="block mt-2 max-w-full" />
      </label>
      <button type="button" disabled={pending || !appearance.logoUrl} onClick={() => void save({ logoUrl: '' })} className="px-3 py-1.5 border rounded-lg text-xs disabled:opacity-50">{t('appearance.resetLogo')}</button>
    </div>

    <div className="rounded-xl border border-[#E3D9C8] p-4 space-y-3">
      <h3 className="font-bold">{t('appearance.background')}</h3>
      {appearance.heroBackgroundUrl && <img src={appearance.heroBackgroundUrl} alt={t('appearance.background')} className="max-h-48 w-full object-contain rounded-xl bg-[#FAF7F2]" />}
      <label className="block text-xs">{t('appearance.upload')}
        <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" disabled={pending} onChange={e => { void upload(e.target.files?.[0], 'heroBackgroundUrl'); e.target.value = ''; }} className="block mt-2 max-w-full" />
      </label>
      <label className="block text-xs" htmlFor="hero-background-opacity">{t('appearance.transparency')}: {appearance.heroBackgroundOpacity}%
        <input id="hero-background-opacity" type="range" min="0" max="100" step="1" value={appearance.heroBackgroundOpacity} disabled={pending} onChange={e => setAppearance(current => ({ ...current, heroBackgroundOpacity: Number(e.target.value) }))} className="mt-2 block w-full accent-[#173B28]" />
      </label>
      <p className="text-[11px] text-[#7A6D5C]">{t('appearance.opacityHelp')}</p>
      <label className="block text-xs">{t('appearance.backgroundFit')}
        <select value={appearance.heroBackgroundFit} disabled={pending} onChange={e => setAppearance(current => ({ ...current, heroBackgroundFit: e.target.value as BackgroundFit }))} className="block mt-1 w-full rounded-lg border p-2">
          {(['cover', 'contain', 'stretch', 'tile', 'zoom'] as const).map(fit => <option key={fit} value={fit}>{t(`appearance.fit.${fit}`)}</option>)}
        </select>
      </label>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={pending} onClick={() => void save({ heroBackgroundOpacity: appearance.heroBackgroundOpacity, heroBackgroundFit: appearance.heroBackgroundFit })} className="px-3 py-1.5 rounded-lg bg-[#173B28] text-white text-xs disabled:opacity-50">{t('appearance.saveTransparency')}</button>
        <button type="button" disabled={pending || !appearance.heroBackgroundUrl} onClick={() => void save({ heroBackgroundUrl: '', heroBackgroundOpacity: defaultOpacity })} className="px-3 py-1.5 border rounded-lg text-xs disabled:opacity-50">{t('appearance.reset')}</button>
      </div>
    </div>
    <div className="rounded-xl border border-[#E3D9C8] p-4 space-y-3">
      <h3 className="font-bold">{t('appearance.showHeroText')}</h3>
      <p className="text-[11px] leading-5 text-[#7A6D5C]">{t('appearance.heroTextSharedHint')}</p>
      <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={appearance.heroTextEnabled} disabled={pending} onChange={e => { const enabled = e.target.checked; setAppearance(current => ({ ...current, heroTextEnabled: enabled })); void save({ heroTextEnabled: enabled }); }} />{t('appearance.showHeroText')}</label>
    </div>
    <div className="rounded-xl border border-[#E3D9C8] p-4 space-y-3">
      <h3 className="font-bold">{t('appearance.mobileBackground')}</h3>
      <p className="text-[11px] text-[#7A6D5C]">{t('appearance.mobileBackgroundHint')}</p>
      {appearance.heroMobileBackgroundUrl && <img src={appearance.heroMobileBackgroundUrl} alt={t('appearance.mobileBackground')} className="max-h-56 w-full object-contain rounded-xl bg-[#FAF7F2]" />}
      <label className="block text-xs">{t('appearance.uploadMobileBackground')}
        <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" disabled={pending} onChange={e => { void upload(e.target.files?.[0], 'heroMobileBackgroundUrl'); e.target.value = ''; }} className="block mt-2 max-w-full" />
      </label>
      <button type="button" disabled={pending || !appearance.heroMobileBackgroundUrl} onClick={() => void save({ heroMobileBackgroundUrl: '' })} className="px-3 py-1.5 border rounded-lg text-xs disabled:opacity-50">{t('appearance.resetMobileBackground')}</button>
    </div>
    {pending && <p role="status" className="text-xs">{t('storage.uploading')}</p>}
    {message && <p role="status" className="text-xs">{message}</p>}
  </section>;
}
