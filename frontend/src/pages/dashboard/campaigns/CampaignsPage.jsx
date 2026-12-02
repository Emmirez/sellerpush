import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import { Info, Layers, Search, SlidersHorizontal, X } from 'lucide-react';
import { api } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { useDebounce } from '../../../hooks/useDebounce.js';
import { PageHeader, Pagination } from '../../../components/ui/Misc.jsx';
import { AsyncBlock } from '../../../components/ui/States.jsx';
import { Input, Select } from '../../../components/ui/Field.jsx';
import CampaignCard from '../../../components/campaigns/CampaignCard.jsx';
import InvestModal from '../../../components/campaigns/InvestModal.jsx';
import EscrowIntro from '../../../components/campaigns/EscrowIntro.jsx';
import SelectControl from '../../../components/ui/Select.jsx';
import { categoryLabel } from '../../../i18n/content.js';

const SORTS = [
  ['newest', 'campaigns.sortNewest'], ['closing_soon', 'campaigns.sortClosing'], ['highest_return', 'campaigns.sortReturn'], ['lowest_minimum', 'campaigns.sortMinimum'],
  ['most_funded', 'campaigns.sortFunded'], ['recently_updated', 'campaigns.sortUpdated'],
];
const INTRO_KEY = 'sp_escrow_intro_hidden';
const introHidden = () => { try { return localStorage.getItem(INTRO_KEY) === '1'; } catch { return false; } };

const EMPTY = { category: '', targetMarket: '', minInvestment: '', maxInvestment: '', minReturn: '', maxDuration: '', minFunded: '', status: '' };

export default function CampaignsPage() {
  const { t } = useTranslation();
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('newest');
  const [filters, setFilters] = useState(EMPTY);
  const [showFilters, setShowFilters] = useState(false);
  const [page, setPage] = useState(1);
  const [investing, setInvesting] = useState(null);
  // The escrow explainer shows first each visit, unless the member ticked "Don't show this again".
  const [intro, setIntro] = useState(() => !introHidden());
  const continueFromIntro = (dontShow) => {
    if (dontShow) { try { localStorage.setItem(INTRO_KEY, '1'); } catch { /* ignore */ } }
    setIntro(false);
    window.scrollTo({ top: 0 });
  };
  const dq = useDebounce(q);
  const { data: meta } = useApi(() => api.get('/campaigns/meta'), []);
  const { data, loading, error, reload } = useApi(() => api.get('/campaigns', { q: dq, sort, page, limit: 12, ...filters }), [dq, sort, page, JSON.stringify(filters)]);
  const activeCount = Object.values(filters).filter(Boolean).length;
  const set = (k) => (e) => { setFilters((f) => ({ ...f, [k]: e.target.value })); setPage(1); };

  if (intro) return <EscrowIntro onContinue={continueFromIntro} />;

  return (
    <div>
      <PageHeader
        icon={Layers}
        title={t('nav.pushCampaigns')}
        subtitle={t('campaigns.subtitle')}
        actions={<button type="button" className="btn-outline btn-sm" onClick={() => setIntro(true)}><Info className="h-4 w-4" />{t('content.escrow.howLink')}</button>}
      />
      <div className="flex flex-col gap-3 sm:flex-row">
        <Input icon={Search} className="flex-1" placeholder={`${t('common.search')}…`} value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        <div className="flex gap-2">
          <div className="sm:w-52"><SelectControl value={sort} onChange={(e) => setSort(e.target.value)} aria-label={t('common.sortBy')} options={SORTS.map(([value, label]) => ({ value, label: t(label) }))} /></div>
          <button className="btn-outline relative" onClick={() => setShowFilters((s) => !s)} aria-expanded={showFilters}>
            <SlidersHorizontal className="h-4 w-4" /><span className="hidden sm:inline">{t('common.filters')}</span>
            {activeCount > 0 && <span className="absolute -end-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-gold-500 text-[10px] text-ink-900">{activeCount}</span>}
          </button>
        </div>
      </div>
      <AnimatePresence>
        {showFilters && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="card card-pad mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Select label={t('campaigns.category')} value={filters.category} onChange={set('category')} placeholder={t('campaigns.all')} options={(meta?.categories || []).map((c) => ({ value: c._id, label: categoryLabel(c.name, t) }))} />
              <Select label={t('campaigns.targetMarket')} value={filters.targetMarket} onChange={set('targetMarket')} placeholder={t('campaigns.all')} options={(meta?.targetMarkets || []).map((m) => ({ value: m, label: m }))} />
              <Input label={t('campaigns.minFrom')} inputMode="decimal" value={filters.minInvestment} onChange={set('minInvestment')} />
              <Input label={t('campaigns.maxTo')} inputMode="decimal" value={filters.maxInvestment} onChange={set('maxInvestment')} />
              <Input label={t('campaigns.returnAtLeast')} inputMode="decimal" value={filters.minReturn} onChange={set('minReturn')} />
              <Input label={t('campaigns.durationUpTo')} inputMode="numeric" value={filters.maxDuration} onChange={set('maxDuration')} />
              <Input label={t('campaigns.fundedAtLeast')} inputMode="numeric" value={filters.minFunded} onChange={set('minFunded')} />
              <Select label={t('common.status')} value={filters.status} onChange={set('status')} placeholder={t('campaigns.openAndFull')}
                options={[{ value: 'published', label: t('campaigns.open') }, { value: 'fully_subscribed', label: t('campaigns.fullySubscribed') }, { value: 'paused', label: t('campaigns.paused') }, { value: 'completed', label: t('campaigns.completed') }]} />
              <div className="flex items-end sm:col-span-2 lg:col-span-4"><button className="btn-ghost btn-sm" onClick={() => setFilters(EMPTY)}><X className="h-4 w-4" />{t('common.clear')}</button></div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="mt-6">
        <AsyncBlock loading={loading} error={error} onRetry={reload} empty={!data?.items?.length} emptyProps={{ icon: Layers, title: t('campaigns.noMatch'), text: t('campaigns.noMatchText') }}>
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {data?.items?.map((c) => <CampaignCard key={c._id} campaign={c} onInvest={setInvesting} />)}
          </div>
          <Pagination page={data?.page} pages={data?.pages} onChange={setPage} />
        </AsyncBlock>
      </div>
      <InvestModal open={!!investing} campaign={investing} onClose={() => setInvesting(null)} onDone={reload} />
    </div>
  );
}
