import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Clock, PackageX, PackageOpen, Truck } from 'lucide-react';
import { StatCard, Tabs } from '../../ui/Misc.jsx';
import RecordManager from '../RecordManager.jsx';
import { formatMoney } from '../../../utils/format.js';

const STATUS = [{ value: 'pending', label: 'st.pending' }, { value: 'unshipped', label: 'st.unshipped' }, { value: 'shipped', label: 'st.shipped' }, { value: 'cancelled', label: 'st.cancelled' }];
const FIELDS = [
  { key: 'orderId', label: 'st.orderId', type: 'text', required: true },
  { key: 'date', label: 'st.orderDate', type: 'date', required: true },
  { key: 'product', label: 'st.product', type: 'text', required: true },
  { key: 'quantity', label: 'st.quantity', type: 'number', required: true },
  { key: 'value', label: 'st.orderValue', type: 'number', required: true },
  { key: 'status', label: 'st.status', type: 'select', options: STATUS, default: 'pending', required: true },
  { key: 'shipBy', label: 'st.shipBy', type: 'date' },
  { key: 'shippedAt', label: 'st.shippedDate', type: 'date' },
];

export default function OrdersTool({ records, reload }) {
  const { t } = useTranslation();
  const [tab, setTab] = useState('all');
  const count = (s) => records.filter((r) => r.status === s).length;
  const shown = tab === 'all' ? records : records.filter((r) => r.status === tab);
  const statusLabel = (s) => t(STATUS.find((x) => x.value === s)?.label || 'st.pending');
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon={Clock} label={t('st.pending')} value={count('pending')} />
        <StatCard icon={PackageOpen} tone="blue" label={t('st.unshipped')} value={count('unshipped')} />
        <StatCard icon={Truck} tone="green" label={t('st.shipped')} value={count('shipped')} />
        <StatCard icon={PackageX} tone="red" label={t('st.cancelled')} value={count('cancelled')} />
      </div>
      <Tabs tabs={[{ value: 'all', label: t('st.all'), count: records.length }, ...STATUS.map((s) => ({ ...s, label: t(s.label), count: count(s.value) }))]} value={tab} onChange={setTab} />
      <RecordManager dataset="orders" fields={FIELDS} records={shown} onChanged={reload} title={t('st.orders')}
        columns={[FIELDS[0], FIELDS[1], FIELDS[2], FIELDS[3], { key: 'value', label: 'st.value', render: (r) => formatMoney(r.value) }, { key: 'status', label: 'st.status', render: (r) => statusLabel(r.status) }]} />
    </div>
  );
}
