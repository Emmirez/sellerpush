import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import {
  applySiteDirection, getSiteLanguage, loadTranslator, pageIsTranslated, patchDomForTranslation, restoreSavedLanguage,
} from '../../i18n/googleTranslate.js';

patchDomForTranslation();
restoreSavedLanguage();

/**
 * Mount once inside the router. Loads Google's translator when a non-English language is chosen,
 * and keeps the admin dashboard in English.
 */
export default function GoogleTranslate() {
  const { pathname } = useLocation();
  const inAdmin = pathname.startsWith('/admin');

  useEffect(() => {
    const lang = getSiteLanguage();
    if (lang === 'en') { applySiteDirection('en'); return; }
    if (inAdmin) {
      // Admin stays English. If the page is already translated (came from the site), reload clean.
      if (pageIsTranslated() || document.getElementById('sp-google-translate')) { window.location.reload(); return; }
      applySiteDirection('en');
      return;
    }
    applySiteDirection(lang);
    loadTranslator();
  }, [inAdmin]);

  return null;
}