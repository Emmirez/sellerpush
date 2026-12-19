import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Bookmark, BookmarkCheck, CalendarClock, CircleDollarSign, Globe2, Timer, TrendingUp } from 'lucide-react';
import Money from '../ui/Money.jsx';
import StatusBadge from '../ui/StatusBadge.jsx';
import { api } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { expectedProfit, fundingPct, totalReturnPct } from './campaignMath.js';
import { formatDate, formatPct, cn } from '../../utils/format.js';
import { categoryLabel } from '../../i18n/content.js';
import ProductFacts from './ProductFacts.jsx';
import ShareCampaignButton from './ShareCampaignButton.jsx';

export default function CampaignCard({ campaign: c, onInvest, onWatchChange }) {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const [watched, setWatched] = useState(!!c.watched);
  const pct = fundingPct(c);

const displayedRaised =
  (c?.fundedPercentOverride != null
    ? (Number(c.fundingTarget || 0) *
        Number(c.fundedPercentOverride)) / 100
    : 0) + Number(c?.raised || 0);

    // Real amount still open for investment (actual money raised, up to the maximum funding cap).
  const capacityLeft = Math.max(0, Number(c.maxFunding > c.fundingTarget ? c.maxFunding : c.fundingTarget || 0) - Number(c.raised || 0));

  const investable =
  c.acceptInvestments !== false &&
  c.status === 'published' &&
  new Date(c.closingDate) > new Date();

  const toggleWatch = async (e) => {
    e.preventDefault();
    const next = !watched;
    setWatched(next);
    try {
      if (next) await api.post(`/watchlist/${c._id}`); else await api.del(`/watchlist/${c._id}`);
      onWatchChange?.(c._id, next);
    } catch (err) { setWatched(!next); toast.error(err); }
  };

  return (
    <motion.article layout whileHover={{ y: -4 }} className="card group flex h-full flex-col overflow-hidden">
      <Link to={`/dashboard/campaigns/${c._id}`} className="relative block aspect-[16/9] overflow-hidden">
        <img src={c.image || 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=800&q=60'} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-900 via-ink-900/20 to-transparent" />
        <div className="absolute start-3 top-3 flex gap-2"><StatusBadge status={c.status} className="bg-ink-900/80 backdrop-blur" /></div>
        <ShareCampaignButton campaign={c} className="absolute end-14 top-3 grid h-9 w-9 place-items-center rounded-full bg-ink-900/80 text-gold-300 backdrop-blur hover:bg-ink-900" />
        <button onClick={toggleWatch} className="absolute end-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-ink-900/80 text-gold-300 backdrop-blur hover:bg-ink-900" aria-label={watched ? t('campaign.removeWatchlist') : t('campaign.addWatchlist')}>
          {watched ? <BookmarkCheck className="h-4 w-4 fill-current" /> : <Bookmark className="h-4 w-4" />}
        </button>
        <span className="absolute bottom-3 start-3 chip bg-gold-500 text-ink-900">{categoryLabel(c.category?.name || c.categoryName)}</span>
      </Link>
      <div className="flex flex-1 flex-col p-5">
        <Link to={`/dashboard/campaigns/${c._id}`}><h3 className="text-2xl font-bold leading-tight hover:text-gold-300">{c.name}</h3></Link>
        <ProductFacts campaign={c} className="mt-2" />
        <p className="mt-1 line-clamp-2 text-sm text-sand-400">{c.description}</p>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-sand-400">
          <span className="flex items-center gap-1"><Globe2 className="h-3.5 w-3.5 text-gold-500" />{c.targetMarket}</span>
        {c.marketDemand && <span className="flex min-w-0 items-start gap-1"><TrendingUp className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold-500" /><span className="line-clamp-2">{t('campaign.marketDemand')}: {c.marketDemand}</span></span>}  
        </div>
        <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-ink-900/70 p-2"><dt className="text-[10px] uppercase tracking-wider text-sand-500">{t('campaign.expectedReturn')}</dt><dd className="font-display text-xl font-bold text-gold-300">{formatPct(totalReturnPct(c), i18n.language)}</dd></div>
          <div className="rounded-xl bg-ink-900/70 p-2"><dt className="text-[10px] uppercase tracking-wider text-sand-500">{t('campaign.duration')}</dt><dd className="font-display text-xl font-bold">{t('campaign.days', { count: c.durationDays })}</dd></div>
          <div className="rounded-xl bg-ink-900/70 p-2"><dt className="text-[10px] uppercase tracking-wider text-sand-500">{t('campaign.minimum')}</dt><dd className="font-display text-xl font-bold"><Money usd={c.minInvestment} compact localClassName="hidden" /></dd></div>
        </dl>
        <div className="mt-4">
          <div className="flex justify-between text-xs"><span className="font-bold text-sand-300">{t('campaign.funded', { pct: pct.toFixed(0) })}</span><span className="text-sand-500"><Money usd={displayedRaised} compact localClassName="hidden" />/ <Money usd={c.fundingTarget} compact localClassName="hidden" /></span></div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-ink-600">
            <motion.div initial={{ width: 0 }} whileInView={{ width: `${pct}%` }} viewport={{ once: true }} transition={{ duration: 1 }} className={cn('h-full rounded-full', pct >= 100 ? 'bg-profit' : 'bg-gradient-to-r from-gold-300 to-gold-500')} />
          </div>
          {investable && capacityLeft > 0 && <p className="mt-1.5 text-end text-xs text-sand-400">{t('campaign.left')}: <Money usd={capacityLeft} compact localClassName="hidden" /></p>}
        </div>
        <div className="mt-3 flex flex-wrap justify-between gap-2 text-xs text-sand-500">
          <span className="flex items-center gap-1"><CalendarClock className="h-3.5 w-3.5" />{t('campaign.closes', { date: formatDate(c.closingDate, i18n.language) })}</span>
          <span className="flex items-center gap-1"><Timer className="h-3.5 w-3.5" />{t('campaign.expectedPayout')} ({t('campaign.minimum').toLowerCase()}): <Money usd={Number(c.minInvestment) + expectedProfit(c.minInvestment, c)} localClassName="hidden" /></span>
        </div>
        <div className="mt-auto pt-4">
          <button className="btn-gold w-full" disabled={!investable} onClick={() => onInvest?.(c)}><CircleDollarSign className="h-5 w-5" />{t('campaign.invest')}</button>
        </div>
      </div>
    </motion.article>
  );
}
