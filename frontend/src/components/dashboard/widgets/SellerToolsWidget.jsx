import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SELLER_TOOLS } from '../../../data/sellerTools.js';
import SellerToolCard from '../../seller/SellerToolCard.jsx';
import UpgradeModal from '../../seller/UpgradeModal.jsx';

export default function SellerToolsWidget({ access, onUpgraded }) {
  const { t } = useTranslation();
  const [locked, setLocked] = useState(null);
  const active = !!access?.active;
  return (
    <section>
      <h3 className="text-2xl font-bold">{t('seller.title')}</h3>
      <p className="text-sm text-sand-400">{t('seller.subtitle')}</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {SELLER_TOOLS.map((tool) => <SellerToolCard key={tool.key} tool={tool} unlocked={active} onLocked={setLocked} />)}
      </div>
    <UpgradeModal open={!!locked} tool={locked} onClose={() => setLocked(null)} onUpgraded={onUpgraded} />  
    </section>
  );
}
