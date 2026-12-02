import { useTranslation } from 'react-i18next';
import { ArrowLeftRight } from 'lucide-react';
import WidgetCard from './WidgetCard.jsx';
import { Bars } from '../../charts/ChartKit.jsx';

export default function FlowsChart({ data }) {
  const { t } = useTranslation();
  return (
    <WidgetCard title={t('dash.depositsWithdrawals')} subtitle={t('dash.flowsSub')} icon={ArrowLeftRight}>
      <Bars data={data} series={[{ key: 'deposits', name: 'Deposits', color: '#3ecf8e' }, { key: 'withdrawals', name: 'Withdrawals', color: '#f0566a' }]} />
    </WidgetCard>
  );
}
