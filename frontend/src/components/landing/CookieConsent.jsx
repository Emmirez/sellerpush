import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Cookie } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { getConsent, setConsent, track } from '../../services/analytics.js';

export default function CookieConsent() {
  const { t } = useTranslation();
  const [show, setShow] = useState(false);
  useEffect(() => { setShow(!getConsent()); }, []);

  const decide = (value) => {
    setConsent(value);
    setShow(false);
    if (value === 'accepted') track('page_view');
  };

  return (
    <AnimatePresence>
      {show && (
        <motion.div initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 80, opacity: 0 }}
          className="fixed inset-x-3 bottom-3 z-[60] mx-auto max-w-xl rounded-3xl border border-gold-500/25 bg-ink-800/95 p-5 shadow-card backdrop-blur sm:bottom-5"
          role="dialog" aria-label={t('content.footer.cookies')}>
          <div className="flex gap-3">
            <Cookie className="h-6 w-6 shrink-0 text-gold-400" />
            <p className="text-sm text-sand-300">{t('landing.cookieText')} <Link to="/legal/cookies" className="text-gold-300 underline">{t('content.footer.cookies')}</Link></p>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button className="btn-outline btn-sm" onClick={() => decide('rejected')}>{t('landing.cookieReject')}</button>
            <button className="btn-gold btn-sm" onClick={() => decide('accepted')}>{t('landing.cookieAccept')}</button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
