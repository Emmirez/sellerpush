import { useTranslation } from 'react-i18next';
import { BarChart3, Package, ShoppingCart, Tag } from 'lucide-react';
import { StatCard } from '../../ui/Misc.jsx';
import RecordManager from '../RecordManager.jsx';
import { SALES_FIELDS, sumBy } from './salesFields.js';
import { formatMoney } from '../../../utils/format.js';

export default function SalesDashboardTool({ records, reload }) {
  const { t } = useTranslation();
  const sales = sumBy(records, 'salesValue');
  const units = sumBy(records, 'units');
  const orders = sumBy(records, 'orders');
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={BarChart3} label={t('st.totalSales')} value={formatMoney(sales)} />
        <StatCard icon={Package} tone="blue" label={t('st.unitsOrdered')} value={units.toLocaleString()} />
        <StatCard icon={Tag} tone="green" label={t('st.avgPrice')} value={formatMoney(units ? sales / units : 0)} sub={t('st.salesPerUnit')} />
        <StatCard icon={ShoppingCart} label={t('st.orders')} value={orders.toLocaleString()} />
      </div>
      <RecordManager dataset="sales" fields={SALES_FIELDS} records={records} onChanged={reload} title={t('st.salesEntries')} />
    </div>
  );
}
