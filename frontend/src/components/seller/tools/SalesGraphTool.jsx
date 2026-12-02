import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Tabs } from '../../ui/Misc.jsx';
import WidgetCard from '../../dashboard/widgets/WidgetCard.jsx';
import { AreaTrend } from '../../charts/ChartKit.jsx';
import RecordManager from '../RecordManager.jsx';
import { SALES_FIELDS, groupBy, sumBy } from './salesFields.js';

const METRICS = [{ value: 'salesValue', label: 'st.salesValue' }, { value: 'units', label: 'st.unitsSold' }, { value: 'orders', label: 'st.orders' }];

export default function SalesGraphTool({ records, reload }) {
  const { t } = useTranslation();
  const [metric, setMetric] = useState('salesValue');
  const [bucket, setBucket] = useState('day');
  const data = useMemo(() => {
    const key = (r) => { const d = new Date(r.date); return bucket === 'month' ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` : d.toISOString().slice(0, 10); };
    return [...groupBy(records, key).entries()].sort(([a], [b]) => a.localeCompare(b)).map(([label, rows]) => ({ label, value: sumBy(rows, metric) }));
  }, [records, metric, bucket]);
  const metrics = METRICS.map((m) => ({ ...m, label: t(m.label) }));
  return (
    <div className="space-y-5">
      <WidgetCard title={t('st.salesOverTime')} action={<Tabs tabs={[{ value: 'day', label: t('st.daily') }, { value: 'month', label: t('st.monthly') }]} value={bucket} onChange={setBucket} />}>
        <Tabs className="mb-4 w-fit" tabs={metrics} value={metric} onChange={setMetric} />
        <AreaTrend data={data} money={metric === 'salesValue'} height={300} series={[{ key: 'value', name: metrics.find((m) => m.value === metric).label }]} />
      </WidgetCard>
      <RecordManager dataset="sales" fields={SALES_FIELDS} records={records} onChanged={reload} title={t('st.salesEntries')} />
    </div>
  );
}
