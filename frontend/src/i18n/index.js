import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.js';
import fr from './locales/fr.js';
import de from './locales/de.js';
import es from './locales/es.js';
import pt from './locales/pt.js';
import ar from './locales/ar.js';
import nl from './locales/nl.js';
import sv from './locales/sv.js';
import no from './locales/no.js';
import da from './locales/da.js';
import fi from './locales/fi.js';
import pl from './locales/pl.js';
import cs from './locales/cs.js';
import hu from './locales/hu.js';
import ro from './locales/ro.js';
import el from './locales/el.js';
import bg from './locales/bg.js';

export const LANGUAGES = [
  { code: 'en', label: 'English', native: 'English', dir: 'ltr' },
  { code: 'fr', label: 'French', native: 'Français', dir: 'ltr' },
  { code: 'de', label: 'German', native: 'Deutsch', dir: 'ltr' },
  { code: 'es', label: 'Spanish', native: 'Español', dir: 'ltr' },
  { code: 'pt', label: 'Portuguese', native: 'Português', dir: 'ltr' },
  { code: 'ar', label: 'Arabic', native: 'العربية', dir: 'rtl' },
  { code: 'nl', label: 'Dutch', native: 'Nederlands', dir: 'ltr' },
  { code: 'sv', label: 'Swedish', native: 'Svenska', dir: 'ltr' },
  { code: 'no', label: 'Norwegian', native: 'Norsk', dir: 'ltr' },
  { code: 'da', label: 'Danish', native: 'Dansk', dir: 'ltr' },
  { code: 'fi', label: 'Finnish', native: 'Suomi', dir: 'ltr' },
  { code: 'pl', label: 'Polish', native: 'Polski', dir: 'ltr' },
  { code: 'cs', label: 'Czech', native: 'Čeština', dir: 'ltr' },
  { code: 'hu', label: 'Hungarian', native: 'Magyar', dir: 'ltr' },
  { code: 'ro', label: 'Romanian', native: 'Română', dir: 'ltr' },
  { code: 'el', label: 'Greek', native: 'Ελληνικά', dir: 'ltr' },
  { code: 'bg', label: 'Bulgarian', native: 'Български', dir: 'ltr' },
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
       resources: {
      en: { translation: en }, fr: { translation: fr }, de: { translation: de }, es: { translation: es }, pt: { translation: pt }, ar: { translation: ar }, nl: { translation: nl },
      sv: { translation: sv }, no: { translation: no }, da: { translation: da }, fi: { translation: fi }, pl: { translation: pl },
      cs: { translation: cs }, hu: { translation: hu }, ro: { translation: ro }, el: { translation: el }, bg: { translation: bg },
    },
    lng: 'en', // English is always the default for new visitors, regardless of browser language
    fallbackLng: 'en',
    postProcess: ['markEnglishFallback'],
    interpolation: { escapeValue: false },
    returnNull: false,
  });

export function applyDocumentLanguage(code) {
  const lang = LANGUAGES.find((l) => l.code === code) ? code : 'en';
  document.documentElement.lang = lang;
  document.documentElement.dir = isRtl(lang) ? 'rtl' : 'ltr';
  return lang;
}

/** Pick a CMS field that may be a plain string or a { en, fr, ... } map. */
export function localized(value, lang) {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  if (value[lang]) return value[lang];
  return value.en ? (lang === 'en' ? value.en : `${value.en}`) : '';
}

export default i18n;
