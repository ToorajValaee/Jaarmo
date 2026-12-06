import { useState } from 'react';
import { Check, CheckCheck, Globe2, Languages, RotateCcw, Save, Search, SearchX } from 'lucide-react';
import { AVAILABLE_LANGUAGES, useLanguage, type Language } from '../language/translations';
import { RESOURCE_KEYS, getLanguageSettings, saveLanguageSettings, getResource, saveResource } from '../language/store';

const inputClass = 'w-full min-w-0 rounded-xl border border-[#D5CBBC] bg-white px-3.5 py-2.5 text-xs text-[#173B28] shadow-xs transition-colors focus:outline-none focus:border-[#7DB04B] focus:ring-2 focus:ring-[#7DB04B]/15';
const focusClass = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7DB04B] focus-visible:ring-offset-2';

export function LanguageManager() {
  const { lang, t, formatNumber } = useLanguage();
  const [editing, setEditing] = useState<Language>(lang);
  const [query, setQuery] = useState('');
  const [missing, setMissing] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState<string | null>(null);
  const [error,setError] = useState('');
  const run = async (action: () => Promise<void>) => {
    setError('');
    try { await action(); } catch { setError(t('storage.saveFailed')); }
  };
  const settings = getLanguageSettings();
  const missingCount = RESOURCE_KEYS.filter(key => !getResource(key, editing).trim()).length;
  const keys = RESOURCE_KEYS.filter(key => (!missing || !getResource(key, editing).trim()) &&
    (key.toLowerCase().includes(query.toLowerCase()) || getResource(key, editing).toLowerCase().includes(query.toLowerCase())));

  return <div className="space-y-5 animate-fadeIn">
    {error && <p role="alert" className="p-3 bg-red-50 text-red-900 rounded-xl">{error}</p>}
    <section className="bg-white rounded-2xl border border-[#E3D9C8] p-5 shadow-xs">
      <div className="flex items-start gap-3">
        <div className="w-11 h-11 shrink-0 rounded-2xl bg-[#EBF3E8] border border-[#BCD8B6] flex items-center justify-center">
          <Languages className="w-5 h-5 text-[#245E35]" />
        </div>
        <div className="min-w-0">
          <h2 className="font-bold text-lg text-[#173B28]">{t('language.manager')}</h2>
          <p className="text-xs text-[#7A6D5C] leading-relaxed mt-1 max-w-3xl">{t('language.fallback')}</p>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-5">
        {AVAILABLE_LANGUAGES.map(language => {
          const enabled = settings.enabled.includes(language.code);
          const isDefault = settings.defaultLanguage === language.code;
          return <div key={language.code} className={`rounded-2xl border p-4 transition-colors ${enabled ? 'bg-[#FAF7F2] border-[#DDD3C2]' : 'bg-white border-[#EAE1D2]'}`}>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-white border border-[#E3D9C8] flex items-center justify-center text-lg" aria-hidden="true">{language.flag}</span>
                <div><h3 className="text-sm font-bold text-[#173B28]">{language.nativeName}</h3><span className="text-[10px] font-mono uppercase text-[#8C8070]">{language.code}</span></div>
              </div>
              <button type="button" role="switch" aria-checked={enabled} aria-label={`${language.nativeName} — ${t('language.enabled')}`}
                disabled={isDefault}
                onClick={() => void run(() => saveLanguageSettings({ ...settings, enabled: enabled ? settings.enabled.filter(code => code !== language.code) : [...settings.enabled, language.code] }))}
                className={`relative h-6 w-11 shrink-0 rounded-full border transition-colors disabled:cursor-default cursor-pointer ${enabled ? 'bg-[#173B28] border-[#173B28]' : 'bg-[#E8DFD0] border-[#D5CBBC]'} ${focusClass}`}>
                <span className={`absolute top-0.5 h-[18px] w-[18px] rounded-full bg-white shadow-sm transition-all ${enabled ? 'end-0.5' : 'start-0.5'}`} />
              </button>
            </div>
            <div className="mt-3 pt-3 border-t border-[#E8DFD0] flex items-center justify-between gap-2">
              <span className={`text-[10px] font-bold ${enabled ? 'text-[#245E35]' : 'text-[#8C8070]'}`}>{t(enabled ? 'language.enabled' : 'language.disabled')}</span>
              <button type="button" disabled={isDefault} onClick={() => void run(() => saveLanguageSettings({ ...settings, defaultLanguage: language.code }))}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold transition-colors cursor-pointer disabled:cursor-default ${isDefault ? 'bg-[#EBF3E8] text-[#245E35]' : 'text-[#7A6D5C] hover:bg-[#EFE7D8] hover:text-[#173B28]'} ${focusClass}`}>
                {isDefault && <Check className="w-3 h-3" />}{t(isDefault ? 'language.default' : 'language.makeDefault')}
              </button>
            </div>
          </div>;
        })}
      </div>
    </section>

    <section className="bg-white rounded-2xl border border-[#E3D9C8] shadow-xs overflow-hidden">
      <div className="p-4 sm:p-5 space-y-4 border-b border-[#E8DFD0]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Globe2 className="w-4 h-4 text-[#7DB04B]" />
            <h3 className="font-bold text-sm text-[#173B28]">{t('language.translations')}</h3>
            <span className="rounded-full px-2 py-0.5 bg-[#FAF7F2] border border-[#E3D9C8] text-[10px] font-bold text-[#7A6D5C]">{formatNumber(keys.length)} / {formatNumber(RESOURCE_KEYS.length)}</span>
          </div>
          <div className="inline-flex self-start items-center gap-1 rounded-xl p-1 bg-[#FAF7F2] border border-[#E3D9C8]" role="group" aria-label={t('language.value')}>
            {AVAILABLE_LANGUAGES.map(language => <button key={language.code} type="button" aria-pressed={editing === language.code}
              onClick={() => { setEditing(language.code); setSaved(null); }}
              className={`px-3 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${editing === language.code ? 'bg-[#173B28] text-white shadow-sm' : 'text-[#7A6D5C] hover:bg-[#EFE7D8]'} ${focusClass}`}>
              {language.nativeName}
            </button>)}
          </div>
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#9A8D7B] pointer-events-none" />
            <input className={`${inputClass} ps-10`} aria-label={t('language.search')} placeholder={t('language.search')} value={query} onChange={e => setQuery(e.target.value)} />
          </div>
          <button type="button" aria-pressed={missing} onClick={() => setMissing(!missing)}
            className={`inline-flex justify-center items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-bold transition-colors cursor-pointer ${missing ? 'bg-[#FEF6E4] border-[#E8C88F] text-[#8C5E1A]' : 'bg-[#FAF7F2] border-[#D5CBBC] text-[#7A6D5C] hover:bg-[#EFE7D8]'} ${focusClass}`}>
            {missing && <Check className="w-3.5 h-3.5" />}{t('language.missing')}
            <span className="rounded-md bg-white/70 px-1.5 py-0.5 text-[10px]">{formatNumber(missingCount)}</span>
          </button>
        </div>
      </div>

      <div className="max-h-[65vh] overflow-y-auto overscroll-contain divide-y divide-[#EBE2D3]">
        {keys.length === 0 ? <div className="p-10 sm:p-14 text-center">
          <div className="w-14 h-14 rounded-2xl border border-[#DDD3C2] bg-[#FAF7F2] flex items-center justify-center mx-auto mb-3"><SearchX className="w-6 h-6 text-[#8C8070]" /></div>
          <p className="font-bold text-sm text-[#173B28]">{t('language.noResults')}</p>
        </div> : keys.map(key => {
          const draftKey = editing + key;
          const original = getResource(key, editing);
          const value = drafts[draftKey] ?? original;
          const changed = value !== original;
          return <div key={key} className="p-4 sm:px-5 space-y-2.5 hover:bg-[#FAF7F2]/60 transition-colors">
            <code dir="ltr" className="block w-fit max-w-full break-all rounded-md bg-[#FAF7F2] border border-[#EAE1D2] px-2 py-1 text-[10px] sm:text-[11px] text-[#7A6D5C]">{key}</code>
            <div className="flex flex-col lg:flex-row gap-2.5 lg:items-start">
              <textarea aria-label={key} dir={editing === 'en' ? 'ltr' : 'rtl'} rows={2} className={`${inputClass} flex-1 resize-y leading-relaxed min-h-[64px]`}
                value={value} placeholder={key} onChange={e => { setDrafts({ ...drafts, [draftKey]: e.target.value }); setSaved(null); }} />
              <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
                <button type="button" disabled={!changed} onClick={() => void run(async () => { await saveResource(key, editing, value); setSaved(draftKey); })}
                  className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#173B28] text-white text-xs font-bold hover:bg-[#204F36] transition-colors shadow-sm cursor-pointer disabled:opacity-40 disabled:cursor-default ${focusClass}`}>
                  {saved === draftKey ? <CheckCheck className="w-3.5 h-3.5 text-[#8CB84B]" /> : <Save className="w-3.5 h-3.5 text-[#8CB84B]" />}
                  {t(saved === draftKey ? 'language.saved' : 'language.save')}
                </button>
                <button type="button" onClick={() => void run(async () => { await saveResource(key, editing, null); setSaved(null); setDrafts(current => { const next = { ...current }; delete next[draftKey]; return next; }); })}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-[#D5CBBC] bg-white text-[#7A6D5C] text-xs font-bold hover:bg-[#F3ECE0] transition-colors cursor-pointer ${focusClass}`}>
                  <RotateCcw className="w-3.5 h-3.5" />{t('language.reset')}
                </button>
              </div>
            </div>
            {saved === draftKey && <p role="status" className="text-[10px] font-bold text-[#245E35]">{t('language.saved')}</p>}
          </div>;
        })}
      </div>
    </section>
  </div>;
}
