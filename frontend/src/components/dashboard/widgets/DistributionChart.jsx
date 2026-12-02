import { useTranslation } from 'react-i18next';
import { PieChart } from 'lucide-react';
import WidgetCard from './WidgetCard.jsx';
import { Donut } from '../../charts/ChartKit.jsx';

export default function DistributionChart({ data }) {
  const { t } = useTranslation();
  return (
    <WidgetCard title={t('dash.campaignDistribution')} subtitle={t('dash.distributionSub')} icon={PieChart}>
      <Donut data={data} />
    </WidgetCard>
  );
}
