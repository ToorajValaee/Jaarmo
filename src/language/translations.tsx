import React, { createContext, useContext, useState, useEffect } from 'react';

export type Language = 'fa' | 'en' | 'ar';

export interface LanguageMeta {
  name: string;
  nativeName: string;
  flag: string;
  code: Language;
  dir: 'rtl' | 'ltr';
}

export const AVAILABLE_LANGUAGES: LanguageMeta[] = [
  { code: 'fa', name: 'Persian', nativeName: 'فارسی', dir: 'rtl', flag: '🇮🇷' },
  { code: 'en', name: 'English', nativeName: 'English', dir: 'ltr', flag: '🇬🇧' },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', dir: 'rtl', flag: '🇸🇦' }
];


import { getLanguageSettings, translate, subscribeLanguages } from './store';

interface LanguageContextType {
  lang: Language;
  t: (key: string, params?: Record<string, string | number>) => string;
  isRtl: boolean;
  availableLanguages: LanguageMeta[];
  setLang: (lang: Language) => void;
  formatNumber: (num: number) => string;
}
export const LanguageContext = createContext<LanguageContextType>({
  lang: 'fa', t: (key, params) => translate(key, 'fa', params), isRtl: true,
  availableLanguages: AVAILABLE_LANGUAGES, setLang: () => {},
  formatNumber: n => n.toLocaleString('fa-IR'),
});
export const useLanguage = () => useContext(LanguageContext);
export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [selected, setSelected] = useState<Language>(() => {
    try { return localStorage.getItem('jaarmo_lang') as Language || getLanguageSettings().defaultLanguage; }
    catch { return 'fa'; }
  });
  const [, refresh] = useState(0);
  useEffect(() => subscribeLanguages(() => refresh(n => n + 1)), []);
  const settings = getLanguageSettings();
  const lang = settings.enabled.includes(selected) ? selected : settings.defaultLanguage;
  const isRtl = lang !== 'en';
  const setLang = (next: Language) => {
    if (!settings.enabled.includes(next)) return;
    setSelected(next);
    localStorage.setItem('jaarmo_lang', next);
  };
  useEffect(() => {
    document.documentElement.dir = isRtl ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
  }, [lang, isRtl]);
  return <LanguageContext.Provider value={{ lang, t: (key, params) => translate(key, lang, params), isRtl,
    availableLanguages: AVAILABLE_LANGUAGES.filter(l => settings.enabled.includes(l.code)), setLang,
    formatNumber: n => n.toLocaleString(lang === 'fa' ? 'fa-IR' : lang === 'ar' ? 'ar-SA' : 'en-US'),
  }}><div dir={isRtl ? 'rtl' : 'ltr'} className={isRtl ? 'font-sans-persian' : ''}>{children}</div></LanguageContext.Provider>;
};
