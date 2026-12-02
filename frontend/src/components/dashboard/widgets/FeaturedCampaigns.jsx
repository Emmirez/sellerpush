import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Layers } from 'lucide-react';
import CampaignCard from '../../campaigns/CampaignCard.jsx';
import InvestModal from '../../campaigns/InvestModal.jsx';
import { EmptyState } from '../../ui/States.jsx';

export default function FeaturedCampaigns({ items = [], onChange }) {
  const { t } = useTranslation();
  const [investing, setInvesting] = useState(null);
  return (
    <section>
      <div className="mb-4 flex items-end justify-between">
        <div><h3 className="text-2xl font-bold">{t('nav.pushCampaigns')}</h3><p className="text-sm text-sand-400">{t('dash.featuredSub')}</p></div>
        <Link to="/dashboard/campaigns" className="text-sm font-bold text-gold-400 hover:underline">{t('common.view')}</Link>
      </div>
      {!items.length ? <div className="card"><EmptyState icon={Layers} title={t('dash.noOpenCampaigns')} text={t('dash.noOpenCampaignsText')} /></div> : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.slice(0, 3).map((c) => <CampaignCard key={c._id} campaign={c} onInvest={setInvesting} />)}
        </div>
      )}
      <InvestModal open={!!investing} campaign={investing} onClose={() => setInvesting(null)} onDone={onChange} />
    </section>
  );
}
