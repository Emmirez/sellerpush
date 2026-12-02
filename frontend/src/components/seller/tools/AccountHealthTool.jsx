import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { HeartPulse, ShieldAlert, Timer } from 'lucide-react';
import { StatCard } from '../../ui/Misc.jsx';
import RecordManager from '../RecordManager.jsx';
import { api } from '../../../api/client.js';

const TYPES = [{ value: 'policy_violation', label: 'st.policyViolation' }, { value: 'order_defect', label: 'st.orderDefect' }, { value: 'late_shipment', label: 'st.lateShipment' }];
const FIELDS = [
  { key: 'type', label: 'st.type', type: 'select', options: TYPES, default: 'policy_violation', required: true },
  { key: 'date', label: 'st.date', type: 'date', required: true },
  { key: 'orderId', label: 'st.relatedOrder', type: 'text' },
  { key: 'description', label: 'st.description', type: 'text', required: true },
];

/** Order defect rate = defects ÷ orders in your Order Management records. */
export default function AccountHealthTool({ records, reload }) {
  const { t } = useTranslation();
  const [orderCount, setOrderCount] = useState(null);
  useEffect(() => { api.get('/seller-tools/orders').then((r) => setOrderCount(r.records.filter((o) => o.status !== 'cancelled').length)).catch(() => setOrderCount(null)); }, [records]);
  const n = (type) => records.filter((r) => r.type === type).length;
  const odr = orderCount ? (n('order_defect') / orderCount) * 100 : null;
  const late = orderCount ? (n('late_shipment') / orderCount) * 100 : null;
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard icon={ShieldAlert} tone="red" label={t('st.policyViolations')} value={n('policy_violation')} />
        <StatCard icon={HeartPulse} tone={odr != null && odr >= 1 ? 'red' : 'green'} label={t('st.odr')} value={odr == null ? '—' : `${odr.toFixed(2)}%`} sub={t('st.defectsSub', { defects: n('order_defect'), orders: orderCount ?? 0 })} />
        <StatCard icon={Timer} tone={late != null && late >= 4 ? 'red' : 'gold'} label={t('st.lateRate')} value={late == null ? '—' : `${late.toFixed(2)}%`} sub={t('st.lateSub', { count: n('late_shipment') })} />
      </div>
      <RecordManager dataset="health" fields={FIELDS} records={records} onChanged={reload} title={t('st.healthRecords')}
        columns={[{ key: 'type', label: 'st.type', render: (r) => t(TYPES.find((x) => x.value === r.type)?.label || 'st.type') }, FIELDS[1], FIELDS[2], FIELDS[3]]} />
    </div>
  );
}
