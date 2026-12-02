import { useTranslation } from 'react-i18next';
import { PageHeader } from '../../../components/ui/Misc.jsx';
import HistoryView from '../../../components/history/HistoryView.jsx';
import { HISTORY } from '../../../components/history/historyConfig.jsx';

export default function HistoryPage({ kind }) {
  const { t } = useTranslation();
  const cfg = HISTORY[kind];
  return (
    <div>
      <PageHeader icon={cfg.icon} title={t(cfg.title)} />
      <HistoryView key={kind} kind={kind} columns={cfg.columns} statuses={cfg.statuses} title={t(cfg.title)} />
    </div>
  );
}
