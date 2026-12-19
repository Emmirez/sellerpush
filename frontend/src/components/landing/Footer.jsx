import { useEffect, useMemo, useState } from 'react';
import { TelegramLink } from '../shared/Telegram.jsx';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Mail, ShieldAlert } from 'lucide-react';
import Logo from '../ui/Logo.jsx';
import { api } from '../../api/client.js';
import { localized } from '../../i18n/index.js';
import { buildCategories, buildContent, englishContent, localizeCategory, overlay } from '../../i18n/content.js';

/** Resolves { en, fr, ... } maps in CMS data to the active language. */
function deepLocalize(obj, lang) {
  if (Array.isArray(obj)) return obj.map((x) => deepLocalize(x, lang));
  if (obj && typeof obj === 'object') {
    const keys = Object.keys(obj);
    if (keys.length && keys.includes('en') && keys.every((k) => k.length === 2)) return localized(obj, lang);
    return Object.fromEntries(keys.map((k) => [k, deepLocalize(obj[k], lang)]));
  }
  return obj;
}

/**
 * Site footer. The landing page passes its content in; other pages (sign-in, register…) leave the
 * props out and the footer loads the same CMS content itself.
 */
export default function Footer({ content: contentProp, categories: categoriesProp }) {
  const { t, i18n } = useTranslation();
  const year = new Date().getFullYear();
  const standalone = contentProp === undefined;
  const [remote, setRemote] = useState(null);
  useEffect(() => {
    if (!standalone) return;
    api.get('/public/content').then(setRemote).catch(() => setRemote({}));
  }, [standalone]);
  const loaded = useMemo(() => {
    if (!standalone) return null;
    const r = deepLocalize(remote || {}, i18n.language);
    const data = (r.sections || []).find((s) => s.key === 'footer')?.data || {};
    return {
      content: overlay(data, englishContent().footer, buildContent(t).footer),
      categories: r.categories?.length ? r.categories.map((c) => localizeCategory(c, t)) : buildCategories(t),
    };
  }, [standalone, remote, i18n.language, t]);
  const content = standalone ? loaded.content : contentProp;
  const categories = (standalone ? loaded.categories : categoriesProp) || [];
  return (
    <footer className="relative border-t border-gold-500/15 bg-ink-950">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <Logo />
            <p className="mt-2 text-sm font-bold tracking-[0.25em] text-gold-400">{t('common.tagline').toUpperCase()}</p>
            <p className="mt-4 max-w-sm text-sm text-sand-400">{content?.about}</p>
            {content?.email && <a href={`mailto:${content.email}`} className="mt-4 inline-flex items-center gap-2 text-sm text-sand-300 hover:text-gold-300"><Mail className="h-4 w-4" />{content.email}</a>}
                        <div className="mt-3"><TelegramLink /></div>
          </div>
          <div>
            <h4 className="text-lg font-bold">{t('content.footer.platform')}</h4>
            <ul className="mt-3 space-y-2 text-sm text-sand-400">
              <li><Link to="/#how" className="hover:text-gold-300">{t('landing.navHow')}</Link></li>
              <li><Link to="/#why" className="hover:text-gold-300">{t('landing.navWhy')}</Link></li>
              <li><Link to="/#faq" className="hover:text-gold-300">{t('landing.navFaq')}</Link></li> 
              <li><Link to="/contact" className="hover:text-gold-300">{t('landing.navContact')}</Link></li>
              <li><Link to="/register" className="hover:text-gold-300">{t('landing.getStarted')}</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-lg font-bold">{t('landing.navCategories')}</h4>
            <ul className="mt-3 space-y-2 text-sm text-sand-400">
              {categories.filter((c) => c.active !== false).slice(0, 6).map((c) => <li key={c.slug || c.name}>{c.name}</li>)}
            </ul>
          </div>
          <div>
            <h4 className="text-lg font-bold">{t('content.footer.legal')}</h4>
            <ul className="mt-3 space-y-2 text-sm text-sand-400">
              <li><Link to="/legal/terms" className="hover:text-gold-300">{t('content.footer.terms')}</Link></li>
              <li><Link to="/legal/privacy" className="hover:text-gold-300">{t('content.footer.privacy')}</Link></li>
              <li><Link to="/legal/risk" className="hover:text-gold-300">{t('content.footer.risk')}</Link></li>
              <li><Link to="/legal/cookies" className="hover:text-gold-300">{t('content.footer.cookies')}</Link></li>
            </ul>
          </div>
        </div>
        <div className="mt-12 flex gap-3 rounded-2xl border border-gold-500/15 bg-ink-900 p-4 text-xs leading-relaxed text-sand-500">
          <ShieldAlert className="h-4 w-4 shrink-0 text-gold-500" />
          <p>{content?.disclaimer || t('landing.riskNote')}</p>
        </div>
        <p className="mt-8 text-center text-xs text-sand-600">© {year} SellerPush. {t('landing.rights')}</p>
      </div>
    </footer>
  );
}
