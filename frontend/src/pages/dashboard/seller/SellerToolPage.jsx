import { Link, Navigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft } from 'lucide-react';
import { api } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { PageHeader } from '../../../components/ui/Misc.jsx';
import { AsyncBlock } from '../../../components/ui/States.jsx';
import { SELLER_TOOLS } from '../../../data/sellerTools.js';
import SalesDashboardTool from '../../../components/seller/tools/SalesDashboardTool.jsx';
import SalesGraphTool from '../../../components/seller/tools/SalesGraphTool.jsx';
import BusinessReportsTool from '../../../components/seller/tools/BusinessReportsTool.jsx';
import InventoryTool from '../../../components/seller/tools/InventoryTool.jsx';
import OrdersTool from '../../../components/seller/tools/OrdersTool.jsx';
import AccountHealthTool from '../../../components/seller/tools/AccountHealthTool.jsx';

const VIEWS = {
  'sales-dashboard': SalesDashboardTool, 'sales-graph': SalesGraphTool, 'business-reports': BusinessReportsTool,
  inventory: InventoryTool, orders: OrdersTool, 'account-health': AccountHealthTool,
};

export default function SellerToolPage() {
  const { tool } = useParams();
  const { t } = useTranslation();
  const def = SELLER_TOOLS.find((x) => x.key === tool);
  const { data, loading, error, reload } = useApi(() => (def ? api.get(`/seller-tools/${def.dataset}`) : Promise.resolve(null)), [tool]);
  if (!def) return <Navigate to="/dashboard/seller-tools" replace />;
  const View = VIEWS[tool];
  const locked = error?.status === 402 || error?.code === 'PREMIUM_REQUIRED';
  return (
    <div>
      <Link to="/dashboard/seller-tools" className="mb-4 inline-flex items-center gap-2 text-sm text-sand-400 hover:text-gold-300"><ArrowLeft className="h-4 w-4 rtl:rotate-180" />{t('seller.title')}</Link>
      <PageHeader icon={def.icon} title={t(def.label)} subtitle={t(def.desc)} />
      {locked ? <Navigate to="/dashboard/seller-tools?upgrade=1" replace /> : (
        <AsyncBlock loading={loading} error={error} onRetry={reload}>
          <View records={data?.records || []} reload={reload} />
        </AsyncBlock>
      )}
    </div>
  );
}
