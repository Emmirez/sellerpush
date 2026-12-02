import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import WidgetCard from '../../dashboard/widgets/WidgetCard.jsx';
import { Bars, Donut } from '../../charts/ChartKit.jsx';
import RecordManager from '../RecordManager.jsx';
import { SALES_FIELDS, groupBy, sumBy } from './salesFields.js';
import { formatMoney } from '../../../utils/format.js';

/** Product performance, sales by hour, manually entered marketplace performance and conversion. */
export default function BusinessReportsTool({ records, reload }) {
  const { t } = useTranslation();
  const byProduct = useMemo(() => [...groupBy(records, (r) => r.product).entries()].map(([product, rows]) => {
    const units = sumBy(rows, 'units'); const orders = sumBy(rows, 'orders'); const sessions = sumBy(rows, 'sessions');
    return { product, sales: sumBy(rows, 'salesValue'), units, orders, sessions, conversion: sessions ? (orders / sessions) * 100 : null };
  }).sort((a, b) => b.sales - a.sales), [records]);
  const byHour = useMemo(() => Array.from({ length: 24 }, (_, h) => ({ label: `${h}:00`, sales: sumBy(records.filter((r) => Number(r.hour) === h), 'salesValue') })), [records]);
  const byMarket = useMemo(() => [...groupBy(records, (r) => r.marketplace || 'Direct').entries()].map(([name, rows]) => ({ name: name === 'Direct' ? t('st.direct') : name, value: sumBy(rows, 'salesValue') })), [records, t]);
  const totalSessions = sumBy(records, 'sessions');
  const totalOrders = sumBy(records, 'orders');

  return (
    <div className="space-y-5">
      <WidgetCard title={t('st.productPerformance')} subtitle={t('st.conversionSub', { pct: totalSessions ? ((totalOrders / totalSessions) * 100).toFixed(2) : '—' })}>
        <div className="overflow-x-auto">
          <table className="table-base"><thead><tr><th>{t('st.product')}</th><th>{t('st.sales')}</th><th>{t('st.units')}</th><th>{t('st.orders')}</th><th>{t('st.sessionsShort')}</th><th>{t('st.conversion')}</th></tr></thead>
            <tbody>{byProduct.map((p) => <tr key={p.product}><td className="font-bold">{p.product}</td><td>{formatMoney(p.sales)}</td><td>{p.units}</td><td>{p.orders}</td><td>{p.sessions || '—'}</td><td>{p.conversion == null ? '—' : `${p.conversion.toFixed(2)}%`}</td></tr>)}</tbody></table>
        </div>
      </WidgetCard>
      <div className="grid gap-5 lg:grid-cols-2">
        <WidgetCard title={t('st.salesByHour')}><Bars data={byHour} series={[{ key: 'sales', name: t('st.sales') }]} /></WidgetCard>
        <WidgetCard title={t('st.marketplacePerf')} subtitle={t('st.marketplaceSub')}><Donut data={byMarket} /></WidgetCard>
      </div>
      <RecordManager dataset="sales" fields={SALES_FIELDS} records={records} onChanged={reload} title={t('st.salesEntries')} />
    </div>
  );
}
