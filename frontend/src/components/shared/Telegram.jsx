import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { cn } from '../../utils/format.js';

/** SellerPush Telegram channel. Change the link here if the channel ever moves. */
export const TELEGRAM_URL = 'https://t.me/SellersPushApp';

/** Telegram logo (blue circle + white paper plane). */
export function TelegramIcon({ className = 'h-6 w-6' }) {
  return (
    <svg viewBox="0 0 240 240" className={className} aria-hidden="true">
      <circle cx="120" cy="120" r="120" fill="#229ED9" />
      <path fill="#fff" d="M54 117.6c35-15.2 58.3-25.3 70-30.2 33.3-13.9 40.2-16.3 44.7-16.4 1 0 3.2.2 4.7 1.4 1.2 1 1.5 2.3 1.7 3.3.2.9.4 3 .2 4.7-1.8 19-9.6 65.1-13.6 86.4-1.7 9-5 12-8.2 12.3-7 .6-12.3-4.6-19-9-10.6-6.9-16.5-11.2-26.8-18-11.8-7.8-4.2-12.1 2.6-19.1 1.8-1.8 32.5-29.8 33.1-32.3.1-.3.1-1.5-.6-2.1-.7-.6-1.7-.4-2.5-.2-1 .2-17.9 11.4-50.6 33.5-4.8 3.3-9.1 4.9-13 4.8-4.3-.1-12.5-2.4-18.6-4.4-7.5-2.4-13.4-3.7-12.9-7.9.3-2.2 3.3-4.4 8.8-6.7z" />
    </svg>
  );
}

/** Inline "Join our Telegram" link for footers and auth pages. */
export function TelegramLink({ className }) {
  const { t } = useTranslation();
  return (
    <a href={TELEGRAM_URL} target="_blank" rel="noopener noreferrer" className={cn('inline-flex items-center gap-2 text-sm font-semibold text-sand-300 hover:text-[#5bc0f0]', className)}>
      <TelegramIcon className="h-5 w-5" />{t('telegram.join')}
    </a>
  );
}

const HIDDEN = ['/dashboard', '/admin', '/u/'];

/** Floating Telegram button on every public page (landing, legal, contact, sign-in, sign-up…). */
export default function TelegramButton() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  if (HIDDEN.some((p) => pathname.startsWith(p))) return null;
  return (
    <a href={TELEGRAM_URL} target="_blank" rel="noopener noreferrer" aria-label={t('telegram.join')} title={t('telegram.join')}
      className="group fixed bottom-5 end-5 z-40 flex items-center gap-2 rounded-full bg-[#229ED9] p-1.5 pe-1.5 text-white shadow-[0_10px_30px_-8px_rgba(34,158,217,0.7)] transition hover:pe-4 hover:brightness-110">
      <TelegramIcon className="h-11 w-11" />
      <span className="hidden max-w-0 overflow-hidden whitespace-nowrap text-sm font-bold transition-all duration-300 group-hover:max-w-[12rem] sm:inline">{t('telegram.join')}</span>
    </a>
  );
}