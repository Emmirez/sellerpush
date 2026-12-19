import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, CalendarClock, CircleDollarSign, FileWarning, Globe2, LineChart, Target, TrendingUp } from 'lucide-react';
import { api } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { AsyncBlock } from '../../../components/ui/States.jsx';
import { KV } from '../../../components/ui/Misc.jsx';
import Money from '../../../components/ui/Money.jsx';
import StatusBadge from '../../../components/ui/StatusBadge.jsx';
import InvestModal from '../../../components/campaigns/InvestModal.jsx';
import { fundingPct, totalReturnPct } from '../../../components/campaigns/campaignMath.js';
import { formatDate, formatPct } from '../../../utils/format.js';
import { categoryLabel } from '../../../i18n/content.js';
import ProductFacts from '../../../components/campaigns/ProductFacts.jsx';
import ShareCampaignButton, { campaignShareUrl } from '../../../components/campaigns/ShareCampaignButton.jsx';
import ShareButtons from '../../../components/shared/ShareButtons.jsx';

export default function CampaignDetailPage() {
  const { id } = useParams();
  const { t, i18n } = useTranslation();
  const { data, loading, error, reload } = useApi(() => api.get(`/campaigns/${id}`), [id]);
  const [investing, setInvesting] = useState(false);
  const c = data?.campaign;
  const pct = fundingPct(c);
  
const displayedRaised =
  (c?.fundedPercentOverride != null
    ? (Number(c.fundingTarget || 0) *
        Number(c.fundedPercentOverride)) / 100
    : 0) + Number(c?.raised || 0);


  return (
    <div>
    <Link
  to="/dashboard/campaigns"
  className="group mb-5 inline-flex items-center gap-2.5 rounded-full border border-gold-500/25 bg-white/[0.03] py-1.5 pe-4 ps-1.5 text-sm font-semibold text-sand-200 backdrop-blur-md transition hover:border-gold-500/60 hover:bg-gold-500/10 hover:text-gold-200"
>
  <span className="grid h-7 w-7 place-items-center rounded-full border border-gold-500/30 bg-gold-500/10 text-gold-300 transition group-hover:-translate-x-0.5 group-hover:border-gold-400 group-hover:bg-gold-500/20 rtl:group-hover:translate-x-0.5">
    <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
  </span>
  <span className="tracking-wide">{t('nav.pushCampaigns')}</span>
</Link>  
      <AsyncBlock loading={loading} error={error} onRetry={reload} empty={!c}>
        {c && (
          <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
            <div className="space-y-6">
              <div className="relative overflow-hidden rounded-3xl border border-gold-500/20">
                <img src={c.image} alt="" className="aspect-[16/8] w-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-ink-900 to-transparent" />
                <div className="absolute bottom-0 p-6">
                  <div className="flex gap-2"><StatusBadge status={c.status} /><span className="chip bg-gold-500 text-ink-900">{categoryLabel(c.category?.name, t)}</span></div>
                                <h1 className="mt-2 text-4xl font-extrabold sm:text-5xl">{c.name}</h1>
                </div>
                <ShareCampaignButton campaign={c} label className="absolute end-4 top-4 flex items-center gap-2 rounded-full bg-ink-900/80 px-4 py-2 text-sm font-bold text-gold-300 backdrop-blur hover:bg-ink-900" /> 
              </div>
                            <ProductFacts campaign={c} variant="panel" />
              <section className="card card-pad"><h2 className="text-2xl font-bold">{t('campaign.about')}</h2><p className="mt-2 whitespace-pre-line text-sand-300">{c.description}</p></section>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="card card-pad"><Globe2 className="h-5 w-5 text-gold-400" /><p className="mt-2 text-xs text-sand-500">{t('campaign.targetMarket')}</p><p className="font-bold">{c.targetMarket}</p></div>
                <div className="card card-pad"><TrendingUp className="h-5 w-5 text-gold-400" /><p className="mt-2 text-xs text-sand-500">{t('campaign.marketDemand')}</p><p className="font-bold">{c.marketDemand || '—'}</p></div>
                <div className="card card-pad"><LineChart className="h-5 w-5 text-gold-400" /><p className="mt-2 text-xs text-sand-500">{t('campaign.salesHistory')}</p><p className="font-bold whitespace-pre-line">{c.salesHistory || '—'}</p></div>
              </div>
             
            </div>
            <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
              <div className="card card-pad">
                <p className="text-sm text-sand-400">{t('campaign.expectedReturn')}</p>
                <p className="font-display text-5xl font-extrabold text-gold-300">{formatPct(totalReturnPct(c), i18n.language)}</p>
                <p className="text-xs text-sand-500">{c.returnType === 'daily' ? t('campaign.dailyReturn', { pct: formatPct(c.returnPct, i18n.language), mode: t(c.compounding ? 'campaign.compounding' : 'campaign.simple') }) : t('campaign.flatReturn')} · {t('campaign.notGuaranteed')}</p>
                <div className="mt-5">
                  <div className="flex justify-between text-sm"><span className="font-bold">{t('campaign.funded', { pct: pct.toFixed(1) })}</span><span className="text-sand-500">
  <Money usd={displayedRaised} localClassName="hidden" />
</span></div>
                  <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-ink-600"><div className="h-full rounded-full bg-gradient-to-r from-gold-300 to-gold-500" style={{ width: `${pct}%` }} /></div>
                </div>
                <div className="mt-5">
                  <KV label={<span className="flex items-center gap-1.5"><Target className="h-4 w-4" />{t('campaign.target')}</span>}><Money usd={c.fundingTarget} /></KV>
                  {c.maxFunding > c.fundingTarget && <KV label={t('campaign.maxFunding')}><Money usd={c.maxFunding} /></KV>}
                  <KV label={t('campaign.minimum')}><Money usd={c.minInvestment} /></KV>
                  <KV label={t('campaign.maximum')}>{c.maxInvestment ? <Money usd={c.maxInvestment} /> : '—'}</KV>
                  <KV label={t('campaign.duration')}>{t('campaign.days', { count: c.durationDays })}</KV>
                  <KV label={<span className="flex items-center gap-1.5"><CalendarClock className="h-4 w-4" />{t('campaign.opens')}</span>}>{formatDate(c.startDate, i18n.language)}</KV>
                  <KV label={t('campaign.closesLabel')}>{formatDate(c.closingDate, i18n.language)}</KV>
                  <KV label={t('campaign.eligibleCurrencies')}>{(c.eligibleCurrencies || ['USD']).join(', ')}</KV>
                </div>
                <button className="btn-gold mt-5 w-full py-3.5" disabled={c.acceptInvestments === false || c.status !== 'published'} onClick={() => setInvesting(true)}><CircleDollarSign className="h-5 w-5" />{t('campaign.invest')}</button>
              </div>
              {data.myInvestments?.length > 0 && (
                <div className="card card-pad">
                  <h3 className="text-lg font-bold">{t('campaign.yourPositions')}</h3>
                  {data.myInvestments.map((inv) => <KV key={inv._id} label={<span className="font-mono text-xs">{inv.reference}</span>}><Money usd={inv.principal} /> <StatusBadge status={inv.status} /></KV>)}
                </div>
              )}
                       <div className="card card-pad">
                <p className="mb-1 font-bold">{t('campaign.share')}</p>
                <p className="mb-3 text-xs text-sand-500">{t('campaign.shareNote')}</p>
                <ShareButtons url={campaignShareUrl(c._id)} text={t('campaign.shareText', { name: c.name })} />
              </div>
            </aside>
          </div>
        )}
      </AsyncBlock>
      <InvestModal open={investing} campaign={c} onClose={() => setInvesting(false)} onDone={reload} />
    </div>
  );
}
