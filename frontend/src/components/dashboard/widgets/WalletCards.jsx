import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { ArrowDownToLine, ArrowLeftRight, BadgeDollarSign, Clock, Gift, Layers, Lock, RefreshCw, Rocket, Wallet } from 'lucide-react';
import Money from '../../ui/Money.jsx';
import { useCurrency } from '../../../context/CurrencyContext.jsx';
import { formatDateTime } from '../../../utils/format.js';

export function QuickActions() {
  const { t } = useTranslation();
  const actions = [
    { to: '/dashboard/deposit', label: t('nav.deposit'), icon: BadgeDollarSign, primary: true },
    { to: '/dashboard/withdraw', label: t('nav.withdraw'), icon: ArrowDownToLine },
    { to: '/dashboard/transfer', label: t('nav.transfer'), icon: ArrowLeftRight },
    { to: '/dashboard/campaigns', label: t('nav.push'), icon: Rocket },
  ];
  return (
    <div className="grid grid-cols-4 gap-2 sm:flex sm:flex-wrap">
      {actions.map((a) => (
        <Link key={a.to} to={a.to} className={a.primary ? 'btn-gold flex-col gap-1 px-2 py-3 sm:flex-row sm:px-4' : 'btn-outline flex-col gap-1 px-2 py-3 sm:flex-row sm:px-4'}>
          <a.icon className="h-5 w-5" /><span className="text-[11px] sm:text-sm">{a.label}</span>
        </Link>
      ))}
    </div>
  );
}

/** "1 USD = 1.3612 CAD": USD is the base currency; every balance is held in USD and shown with the member's local equivalent. */
function RateLine({ local, localInfo, lang }) {
  const { t } = useTranslation();
  if (local === 'USD') {
    return <p className="text-xs text-sand-500">{t('dash.baseCurrencyNote')} · <Link to="/dashboard/settings" className="font-semibold text-gold-400 hover:underline">{t('dash.changeCurrency')}</Link></p>;
  }
  if (!localInfo?.rate) return <p className="text-xs text-sand-500">{t('dash.rateUnavailable', { code: local })}</p>;
  const rate = Number(localInfo.rate).toLocaleString(lang, { minimumFractionDigits: 2, maximumFractionDigits: 4 });
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <span dir="ltr" className="inline-flex items-center gap-1.5 rounded-full border border-gold-500/30 bg-gold-500/10 px-3 py-1 text-xs font-bold text-gold-200">
        1 USD = {rate} {local}
      </span>
      {localInfo.rateUpdatedAt && <span className="text-[11px] text-sand-500">{t('dash.rateUpdated', { time: formatDateTime(localInfo.rateUpdatedAt, lang) })}</span>}
    </div>
  );
}

export default function WalletCards({ wallet, updatedAt, onRefresh, refreshing = false }) {
  const { t, i18n } = useTranslation();
  const { local, localInfo, reload: reloadRates } = useCurrency();
  const refresh = () => { onRefresh?.(); reloadRates?.(); };
  return (
    <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-3xl border border-gold-500/25 bg-gradient-to-br from-ink-700 via-ink-800 to-ink-850 p-6 shadow-card">
        <div className="pointer-events-none absolute -end-16 -top-16 h-56 w-56 rounded-full bg-gold-500/15 blur-3xl" />
        <p className="flex items-center gap-2 text-sm font-semibold text-sand-300"><Wallet className="h-4 w-4 text-gold-400" />{t('dash.availableBalance')}</p>
        <div className="mt-3 font-display text-5xl font-extrabold leading-none sm:text-6xl"><Money usd={wallet?.available} stacked localClassName="mt-2 text-lg" /></div>
        {wallet?.reserved > 0 && <p className="mt-3 flex items-center gap-1.5 text-xs text-sand-400"><Lock className="h-3.5 w-3.5" />{t('dash.reserved')}: <Money usd={wallet.reserved} /></p>}
               <div className="mt-4"><RateLine local={local} localInfo={localInfo} lang={i18n.language} /></div>
        <div className="mt-6"><QuickActions /></div>
        {updatedAt && (
          <div className="mt-5 flex items-center justify-between gap-3 border-t border-white/5 pt-4 text-xs text-sand-500">
            <span className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" />{t('dash.lastUpdated', { time: formatDateTime(updatedAt, i18n.language) })}</span>
            {onRefresh && (
              <button type="button" onClick={refresh} disabled={refreshing} className="inline-flex items-center gap-1.5 rounded-full border border-gold-500/25 px-3 py-1 font-semibold text-gold-300 transition hover:border-gold-400 hover:bg-gold-500/10 disabled:opacity-60" aria-label={t('dash.refresh')}>
                <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />{t('dash.refresh')}
              </button>
            )}
          </div>
        )} 
      </motion.div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="card card-pad">
          <p className="flex items-center gap-2 text-sm font-semibold text-sand-300"><span className="grid h-9 w-9 place-items-center rounded-xl bg-sky-500/10 text-sky-300"><Layers className="h-4 w-4" /></span>{t('dash.activeInvestments')}</p>
          <div className="mt-3 font-display text-3xl font-bold"><Money usd={wallet?.invested} /></div>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="card card-pad">
          <p className="flex items-center gap-2 text-sm font-semibold text-sand-300"><span className="grid h-9 w-9 place-items-center rounded-xl bg-profit/10 text-profit"><Gift className="h-4 w-4" /></span>{t('dash.referralWallet')}</p>
          <div className="mt-3 font-display text-3xl font-bold"><Money usd={wallet?.referral} /></div>
        </motion.div>
      </div>
    </div>
  );
}
