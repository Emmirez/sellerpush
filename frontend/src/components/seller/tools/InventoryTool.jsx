import { useTranslation } from 'react-i18next';
import { AlertTriangle, Boxes, PackageCheck } from 'lucide-react';
import { StatCard } from '../../ui/Misc.jsx';
import RecordManager from '../RecordManager.jsx';
import i18n from '../../../i18n/index.js';

const FIELDS = [
  { key: 'sku', label: 'st.sku', type: 'text', required: true },
  { key: 'name', label: 'st.productName', type: 'text', required: true },
  { key: 'stock', label: 'st.unitsInStock', type: 'number', required: true },
  { key: 'dailySales', label: 'st.avgDailySales', type: 'number' },
  { key: 'leadTimeDays', label: 'st.leadTime', type: 'number' },
  { key: 'safetyDays', label: 'st.safetyStock', type: 'number', default: 7 },
];

/** Restock recommendation: reorder when cover < lead time + safety days; suggest 30 days of cover. */
export function restockAdvice(r) {
  const daily = Number(r.dailySales || 0);
  if (!daily) return { label: i18n.t('st.adviceNone'), tone: 'text-sand-500', qty: 0 };
  const cover = Number(r.stock || 0) / daily;
  const days = cover.toFixed(0);
  const trigger = Number(r.leadTimeDays || 0) + Number(r.safetyDays ?? 7);
  const qty = Math.max(0, Math.ceil(daily * (trigger + 30) - Number(r.stock || 0)));
  if (cover <= trigger) return { label: i18n.t('st.adviceReorder', { qty, days }), tone: 'text-loss', qty };
  if (cover <= trigger + 7) return { label: i18n.t('st.adviceSoon', { days }), tone: 'text-gold-300', qty };
  return { label: i18n.t('st.adviceHealthy', { days }), tone: 'text-profit', qty: 0 };
}

export default function InventoryTool({ records, reload }) {
  const { t } = useTranslation();
  const low = records.filter((r) => restockAdvice(r).tone === 'text-loss').length;
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard icon={Boxes} label={t('st.skusTracked')} value={records.length} />
        <StatCard icon={PackageCheck} tone="green" label={t('st.unitsInStock')} value={records.reduce((s, r) => s + Number(r.stock || 0), 0).toLocaleString()} />
        <StatCard icon={AlertTriangle} tone="red" label={t('st.needRestock')} value={low} />
      </div>
      <RecordManager dataset="inventory" fields={FIELDS} records={records} onChanged={reload} title={t('st.inventoryRecords')}
        columns={[...FIELDS.slice(0, 4), { key: 'advice', label: 'st.restockRec', render: (r) => { const a = restockAdvice(r); return <span className={`font-semibold ${a.tone}`}>{a.label}</span>; } }]} />
    </div>
  );
}
