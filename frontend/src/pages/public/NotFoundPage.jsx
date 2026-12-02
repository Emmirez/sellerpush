import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export default function NotFoundPage() {
  const { t } = useTranslation();
  return (
    <div className="grid min-h-screen place-items-center px-6 text-center glow-grid">
      <div>
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-gold-500/10 text-gold-400"><Compass className="h-7 w-7" /></div>
        <h1 className="mt-6 font-display text-7xl font-extrabold gold-text">404</h1>
        <p className="mt-2 text-sand-400">{t('public.notFoundText')}</p>
        <Link to="/" className="btn-gold mt-6">{t('public.goHome')}</Link>
      </div>
    </div>
  );
}
