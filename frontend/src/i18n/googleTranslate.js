/**
 * Site translation through Google's free website translator.
 * The site is written in English only (locales/en.js). A visitor's language is stored in Google's
 * `googtrans` cookie (plus localStorage), and the page is translated in the browser.
 * English visitors never load anything from Google.
 */

/** code = Google language code, flag = ISO country code for the round flag. Labels are in English. */
export const SITE_LANGUAGES = [
  { code: 'en', label: 'English', flag: 'us' },
  { code: 'es', label: 'Spanish', flag: 'es' },
  { code: 'fr', label: 'French', flag: 'fr' },
  { code: 'de', label: 'German', flag: 'de' },
  { code: 'pt', label: 'Portuguese', flag: 'pt' },
  { code: 'it', label: 'Italian', flag: 'it' },
  { code: 'nl', label: 'Dutch', flag: 'nl' },
  { code: 'ar', label: 'Arabic', flag: 'sa', rtl: true },
  { code: 'zh-CN', label: 'Chinese (Simplified)', flag: 'cn' },
  { code: 'zh-TW', label: 'Chinese (Traditional)', flag: 'tw' },
  { code: 'ja', label: 'Japanese', flag: 'jp' },
  { code: 'ko', label: 'Korean', flag: 'kr' },
  { code: 'hi', label: 'Hindi', flag: 'in' },
  { code: 'ru', label: 'Russian', flag: 'ru' },
  { code: 'uk', label: 'Ukrainian', flag: 'ua' },
  { code: 'pl', label: 'Polish', flag: 'pl' },
  { code: 'tr', label: 'Turkish', flag: 'tr' },
  { code: 'sv', label: 'Swedish', flag: 'se' },
  { code: 'no', label: 'Norwegian', flag: 'no' },
  { code: 'da', label: 'Danish', flag: 'dk' },
  { code: 'fi', label: 'Finnish', flag: 'fi' },
  { code: 'is', label: 'Icelandic', flag: 'is' },
  { code: 'cs', label: 'Czech', flag: 'cz' },
  { code: 'sk', label: 'Slovak', flag: 'sk' },
  { code: 'hu', label: 'Hungarian', flag: 'hu' },
  { code: 'ro', label: 'Romanian', flag: 'ro' },
  { code: 'bg', label: 'Bulgarian', flag: 'bg' },
  { code: 'el', label: 'Greek', flag: 'gr' },
  { code: 'hr', label: 'Croatian', flag: 'hr' },
  { code: 'sr', label: 'Serbian', flag: 'rs' },
  { code: 'bs', label: 'Bosnian', flag: 'ba' },
  { code: 'sl', label: 'Slovenian', flag: 'si' },
  { code: 'mk', label: 'Macedonian', flag: 'mk' },
  { code: 'sq', label: 'Albanian', flag: 'al' },
  { code: 'lt', label: 'Lithuanian', flag: 'lt' },
  { code: 'lv', label: 'Latvian', flag: 'lv' },
  { code: 'et', label: 'Estonian', flag: 'ee' },
  { code: 'ga', label: 'Irish', flag: 'ie' },
  { code: 'mt', label: 'Maltese', flag: 'mt' },
  { code: 'lb', label: 'Luxembourgish', flag: 'lu' },
  { code: 'ca', label: 'Catalan', flag: 'ad' },
  { code: 'iw', label: 'Hebrew', flag: 'il', rtl: true },
  { code: 'fa', label: 'Persian', flag: 'ir', rtl: true },
  { code: 'ur', label: 'Urdu', flag: 'pk', rtl: true },
  { code: 'ps', label: 'Pashto', flag: 'af', rtl: true },
  { code: 'ku', label: 'Kurdish', flag: 'iq' },
  { code: 'bn', label: 'Bengali', flag: 'bd' },
  { code: 'pa', label: 'Punjabi', flag: 'in' },
  { code: 'gu', label: 'Gujarati', flag: 'in' },
  { code: 'mr', label: 'Marathi', flag: 'in' },
  { code: 'ta', label: 'Tamil', flag: 'in' },
  { code: 'te', label: 'Telugu', flag: 'in' },
  { code: 'kn', label: 'Kannada', flag: 'in' },
  { code: 'ml', label: 'Malayalam', flag: 'in' },
  { code: 'ne', label: 'Nepali', flag: 'np' },
  { code: 'si', label: 'Sinhala', flag: 'lk' },
  { code: 'th', label: 'Thai', flag: 'th' },
  { code: 'vi', label: 'Vietnamese', flag: 'vn' },
  { code: 'id', label: 'Indonesian', flag: 'id' },
  { code: 'ms', label: 'Malay', flag: 'my' },
  { code: 'tl', label: 'Filipino', flag: 'ph' },
  { code: 'km', label: 'Khmer', flag: 'kh' },
  { code: 'lo', label: 'Lao', flag: 'la' },
  { code: 'my', label: 'Burmese', flag: 'mm' },
  { code: 'mn', label: 'Mongolian', flag: 'mn' },
  { code: 'kk', label: 'Kazakh', flag: 'kz' },
  { code: 'uz', label: 'Uzbek', flag: 'uz' },
  { code: 'az', label: 'Azerbaijani', flag: 'az' },
  { code: 'ka', label: 'Georgian', flag: 'ge' },
  { code: 'hy', label: 'Armenian', flag: 'am' },
  { code: 'sw', label: 'Swahili', flag: 'ke' },
  { code: 'am', label: 'Amharic', flag: 'et' },
  { code: 'so', label: 'Somali', flag: 'so' },
  { code: 'yo', label: 'Yoruba', flag: 'ng' },
  { code: 'ig', label: 'Igbo', flag: 'ng' },
  { code: 'ha', label: 'Hausa', flag: 'ng' },
  { code: 'zu', label: 'Zulu', flag: 'za' },
  { code: 'xh', label: 'Xhosa', flag: 'za' },
  { code: 'af', label: 'Afrikaans', flag: 'za' },
];

const STORAGE_KEY = 'sp_site_lang';
const SCRIPT_ID = 'sp-google-translate';
const HOLDER_ID = 'google_translate_element';

export const flagUrl = (cc) => `https://flagcdn.com/w40/${cc}.png`;
export const shortCode = (code) => ({ 'zh-CN': 'ZH', 'zh-TW': 'ZH', iw: 'HE' }[code] || code.split('-')[0].toUpperCase());
export const findLanguage = (code) => SITE_LANGUAGES.find((l) => l.code === code) || SITE_LANGUAGES[0];

function readCookieLang() {
  const m = document.cookie.match(/(?:^|;\s*)googtrans=\/[^/;]*\/([^;]+)/);
  return m ? decodeURIComponent(m[1]) : null;
}

/** Current site language (the cookie is the source of truth, because that is what Google reads). */
export function getSiteLanguage() {
  if (typeof document === 'undefined') return 'en';
  const c = readCookieLang();
  if (c && SITE_LANGUAGES.some((l) => l.code === c)) return c;
  return 'en';
}

/** Google may set the cookie on the host and on the parent domain, so write/clear every variant. */
function domainVariants() {
  const host = window.location.hostname;
  const parts = host.split('.');
  const out = [''];
  if (parts.length >= 2 && !/^\d+(\.\d+){3}$/.test(host) && host !== 'localhost') {
    out.push(`;domain=${host}`, `;domain=.${parts.slice(-2).join('.')}`);
  }
  return out;
}

function writeCookie(code) {
  const variants = domainVariants();
  variants.forEach((d) => { document.cookie = `googtrans=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/${d}`; });
  if (code !== 'en') {
    const expires = new Date(Date.now() + 365 * 864e5).toUTCString();
    variants.forEach((d) => { document.cookie = `googtrans=/en/${code};expires=${expires};path=/${d}`; });
  }
}

/** Switch language. The page reloads so Google translates (or restores) everything cleanly. */
export function setSiteLanguage(code) {
  const lang = SITE_LANGUAGES.some((l) => l.code === code) ? code : 'en';
  if (lang === getSiteLanguage()) return;
  writeCookie(lang);
  try { localStorage.setItem(STORAGE_KEY, lang); } catch { /* private mode */ }
  window.location.reload();
}

/** Right-to-left layout for Arabic, Hebrew, Persian, Urdu and Pashto. */
export function applySiteDirection(lang = getSiteLanguage()) {
  document.documentElement.dir = findLanguage(lang).rtl ? 'rtl' : 'ltr';
}

/** True while Google has the page translated. */
export const pageIsTranslated = () => /translated-(ltr|rtl)/.test(document.documentElement.className);

/** Loads Google's translator once. It reads the googtrans cookie and translates the page. */
export function loadTranslator() {
  if (document.getElementById(SCRIPT_ID)) return;
  if (!document.getElementById(HOLDER_ID)) {
    const holder = document.createElement('div');
    holder.id = HOLDER_ID;
    holder.style.display = 'none';
    document.body.appendChild(holder);
  }
  window.spGoogleTranslateInit = () => {
    try {
      // eslint-disable-next-line no-new
          new window.google.translate.TranslateElement({ pageLanguage: 'en', includedLanguages: SITE_LANGUAGES.map((l) => l.code).join(','), autoDisplay: false }, HOLDER_ID);
    } catch { /* Google unavailable: the site simply stays in English */ }
  };
  const s = document.createElement('script');
  s.id = SCRIPT_ID;
  s.async = true;
  s.src = 'https://translate.google.com/translate_a/element.js?cb=spGoogleTranslateInit';
  document.body.appendChild(s);
}

/**
 * Google wraps translated text in <font> tags, which can make React crash with
 * "Failed to execute 'removeChild' on 'Node'". These guards stop that.
 */
export function patchDomForTranslation() {
  if (typeof Node !== 'function' || Node.prototype.__spPatched) return;
  const { removeChild, insertBefore } = Node.prototype;
  Node.prototype.removeChild = function patchedRemoveChild(child) {
    if (child.parentNode !== this) return child;
    return removeChild.call(this, child);
  };
  Node.prototype.insertBefore = function patchedInsertBefore(newNode, ref) {
    if (ref && ref.parentNode !== this) return insertBefore.call(this, newNode, null);
    return insertBefore.call(this, newNode, ref);
  };
  Node.prototype.__spPatched = true;
}

/** One-time: carry an older choice saved before the cookie existed. */
export function restoreSavedLanguage() {
  if (readCookieLang()) return;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && saved !== 'en' && SITE_LANGUAGES.some((l) => l.code === saved)) writeCookie(saved);
  } catch { /* ignore */ }
}