import { useTranslation } from 'react-i18next';
import { CircleDollarSign } from 'lucide-react';
import WidgetCard from './WidgetCard.jsx';
import { Bars } from '../../charts/ChartKit.jsx';

/** Actual credited settlements only — never projected profit. */
export default function ProfitPayoutChart({ data }) {
  const { t } = useTranslation();
  return (
    <WidgetCard title={t('dash.profitPayouts')} subtitle={t('dash.payoutsSub')} icon={CircleDollarSign}>
      <Bars stacked data={data} series={[{ key: 'principal', name: t('history.principalReturned'), color: '#7cb8ff' }, { key: 'profit', name: t('history.profitPaid'), color: '#f8c23a' }]} />
    </WidgetCard>
  );
}
