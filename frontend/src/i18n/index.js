import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.js';


// The site is written in English only. Other languages come from Google's website translator
// (see googleTranslate.js). The old hand-translated files in ./locales are kept but no longer loaded.
export const LANGUAGES = [
  { code: 'en', label: 'English', native: 'English', dir: 'ltr' },
];

export const isRtl = (code) => LANGUAGES.find((l) => l.code === code)?.dir === 'rtl';

/**
 * When a key is missing in the active language we show the English text,
 * clearly marked "(EN)" so it is never mistaken for a translation, and we never
 * show the raw key.
 */
const markFallback = {
  type: 'postProcessor',
  name: 'markEnglishFallback',
  process(value, key, options, translator) {
    const lng = translator.language;
    if (!lng || lng === 'en') return value;
    const keyStr = Array.isArray(key) ? key[0] : key;
    const exists = translator.resourceStore.getResource(lng, 'translation', keyStr) !== undefined;
    return exists ? value : `${value} (EN)`;
  },
};

i18n
  .use(markFallback)
  .use(initReactI18next)
  .init({
    resources: { en: { translation: en } },
    lng: 'en', // English is always the default for new visitors, regardless of browser language
    fallbackLng: 'en',
    postProcess: ['markEnglishFallback'],
    interpolation: { escapeValue: false },
    returnNull: false,
  });

/** The app's own text is always English; the page language and direction are set by googleTranslate.js. */
export function applyDocumentLanguage() {
  return 'en';
}

/** Pick a CMS field that may be a plain string or a { en, fr, ... } map. */
export function localized(value, lang) {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  if (value[lang]) return value[lang];
  return value.en ? (lang === 'en' ? value.en : `${value.en}`) : '';
}

export default i18n;
