import { useState } from 'react';
import { AVAILABLE_LANGUAGES, useLanguage, type Language } from '../language/translations';
import { getLanguageSettings } from '../language/store';
import type { LocalizedRecord, LocalizedFields } from '../language/catalog';
interface Props { value: LocalizedRecord; onChange: (value: LocalizedRecord) => void; fields: (keyof LocalizedFields)[] }
export function LocalizedEditor({ value, onChange, fields }: Props) {
  const { t, lang } = useLanguage();
  const [editing, setEditing] = useState<Language>(lang);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const settings = getLanguageSettings();
  const languages = AVAILABLE_LANGUAGES.filter(l => settings.enabled.includes(l.code) || l.code === value.defaultLanguage);
  const selected = languages.some(l => l.code === editing) ? editing : value.defaultLanguage || settings.defaultLanguage;
  return <section className="border rounded-xl p-3 space-y-3">
    <label>{t('language.default')} <select value={value.defaultLanguage} onChange={e => onChange({ ...value, defaultLanguage: e.target.value as Language })}>
      {languages.map(l => <option key={l.code} value={l.code}>{l.nativeName}</option>)}
    </select></label>
    <div role="tablist" className="flex gap-2">{languages.map(l => <button key={l.code} role="tab" aria-selected={selected === l.code} type="button" className="border rounded p-2" onClick={() => setEditing(l.code)}>{l.nativeName}</button>)}</div>
    <div dir={selected === 'en' ? 'ltr' : 'rtl'} className="space-y-3">{fields.map(field => {
      const raw = value.translations?.[selected]?.[field];
      const text = drafts[selected + ':' + field] ?? (Array.isArray(raw) ? raw.join(', ') : raw || '');
      return <label key={field} className="block">{t('product.' + field)}
        <textarea className="block border rounded p-2 w-full" aria-label={t('product.' + field)} rows={field === 'description' ? 3 : 1} value={text}
          placeholder={selected === value.defaultLanguage ? t('product.' + field) : t('language.missingField')}
          onChange={e => { setDrafts({ ...drafts, [selected + ':' + field]: e.target.value }); onChange({ ...value, translations: { ...value.translations, [selected]: { ...value.translations?.[selected], [field]: field === 'ingredients' ? e.target.value.split(/[,،]/).map(s => s.trim()).filter(Boolean) : e.target.value } } }); }} />
        {!text && selected !== value.defaultLanguage && <small>{t('language.missingField')}</small>}
      </label>;
    })}</div>
  </section>;
}
