import { useTranslation } from 'react-i18next';
import { LineChart } from 'lucide-react';
import WidgetCard from './WidgetCard.jsx';
import { AreaTrend } from '../../charts/ChartKit.jsx';

export default function InvestmentGrowthChart({ data }) {
  const { t } = useTranslation();
  return (
    <WidgetCard title={t('dash.investmentGrowth')} subtitle={t('dash.growthSub')} icon={LineChart}>
      <AreaTrend data={data} series={[{ key: 'invested', name: 'Invested' }]} />
    </WidgetCard>
  );
}
