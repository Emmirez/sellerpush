import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRightLeft, FileSignature, Gift, PauseCircle, Users } from 'lucide-react';
import { api } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { CopyButton, PageHeader, StatCard, Tabs } from '../../../components/ui/Misc.jsx';
import { AsyncBlock, Spinner } from '../../../components/ui/States.jsx';
import { Checkbox, Input } from '../../../components/ui/Field.jsx';
import Modal from '../../../components/ui/Modal.jsx';
import Money from '../../../components/ui/Money.jsx';
import StatusBadge from '../../../components/ui/StatusBadge.jsx';
import SecurityConfirm, { securityReady } from '../../../components/ui/SecurityConfirm.jsx';
import ShareButtons from '../../../components/shared/ShareButtons.jsx';
import WidgetCard from '../../../components/dashboard/widgets/WidgetCard.jsx';
import { AreaTrend, Bars } from '../../../components/charts/ChartKit.jsx';
import { formatDate } from '../../../utils/format.js';

const RANGES = [{ value: '30d', label: 'referral.r30' }, { value: '90d', label: 'referral.r90' }, { value: '12m', label: 'referral.r12' }, { value: 'all', label: 'referral.rAll' }];
const SITE = import.meta.env.VITE_SITE_URL || window.location.origin;

function TermsGate({ terms, onAccepted }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const accept = async () => {
    setBusy(true);
    try { await api.post('/referrals/terms/accept', { version: terms.version }); onAccepted(); } catch (e) { toast.error(e); } finally { setBusy(false); }
  };
  return (
    <div className="card card-pad mx-auto max-w-2xl">
      <h2 className="flex items-center gap-2 text-2xl font-bold"><FileSignature className="h-5 w-5 text-gold-400" />{t('referral.termsTitle')} <span className="text-sm font-normal text-sand-500">v{terms.version}</span></h2>
      <p className="mt-1 text-sm text-sand-400">{terms.renewal ? t('referral.termsChanged') : t('referral.acceptToGet')}</p>
      <div className="mt-4 max-h-80 overflow-y-auto whitespace-pre-line rounded-2xl border border-white/10 bg-ink-950 p-4 text-sm text-sand-300">{terms.text}</div>
      <Checkbox className="mt-4" checked={ok} onChange={setOk} label={t('referral.acceptCheck')} />
      <button className="btn-gold mt-4" disabled={!ok || busy} onClick={accept}>{busy && <Spinner className="h-4 w-4 text-current" />}{t('referral.acceptButton')}</button>
    </div>
  );
}

function TransferModal({ open, onClose, stats, onDone }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [amount, setAmount] = useState('');
  const [sec, setSec] = useState({});
  const [busy, setBusy] = useState(false);
  const n = Number(amount);
  const submit = async () => {
    setBusy(true);
    try { await api.post('/referrals/transfer', { amount: n, ...sec }); toast.success(t('referral.moved')); onClose(); onDone(); } catch (e) { toast.error(e); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title={t('referral.moveTitle')}
      footer={<><button className="btn-ghost" onClick={onClose}>{t('common.cancel')}</button><button className="btn-gold" onClick={submit} disabled={busy || !n || n > stats.transferable || n < (stats.minTransfer || 0) || !securityReady(sec)}>{busy && <Spinner className="h-4 w-4 text-current" />}{t('common.confirm')}</button></>}>
      <div className="space-y-4">
        <div className="flex justify-between rounded-2xl bg-ink-900 p-3 text-sm"><span className="text-sand-400">{t('referral.eligibleToMove')}</span><span className="font-bold"><Money usd={stats.transferable} /></span></div>
        <Input label={t('invest.amountUsd')} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} hint={stats.minTransfer ? t('referral.minimum', { amount: `$${stats.minTransfer}` }) : undefined} />
        <SecurityConfirm value={sec} onChange={setSec} />
      </div>
    </Modal>
  );
}

export default function ReferralsPage() {
  const { t, i18n } = useTranslation();
  const [range, setRange] = useState('12m');
  const [transfer, setTransfer] = useState(false);
  const { data, loading, error, reload } = useApi(() => api.get('/referrals/summary', { range }), [range]);
  const s = data?.stats || {};
  const link = data?.code ? `${SITE}/register?ref=${data.code}` : '';

  return (
    <div>
      <PageHeader icon={Users} title={t('referral.title')} subtitle={t('referral.subtitle')} />
      <AsyncBlock loading={loading && !data} error={error} onRetry={reload}>
        {data && !data.programme?.active && (
          <div className="mb-5 flex gap-3 rounded-2xl border border-gold-500/30 bg-gold-500/10 p-4 text-sm"><PauseCircle className="h-5 w-5 text-gold-400" />{data.programme?.message || t('referral.paused')}</div>
        )}
        {data && !data.termsAccepted ? <TermsGate terms={data.terms} onAccepted={reload} /> : data && (
          <div className="space-y-6">
            <section className="card card-pad grid gap-5 lg:grid-cols-[1fr_1fr]">
              <div>
                <p className="text-sm text-sand-400">{t('referral.code')}</p>
                <div className="mt-1 flex items-center gap-2"><span className="font-display text-4xl font-extrabold tracking-wider text-gold-300">{data.code}</span><CopyButton text={data.code} /></div>
                <p className="mt-4 text-sm text-sand-400">{t('referral.link')}</p>
                <div className="mt-1 flex items-center gap-2 rounded-xl bg-ink-900 px-3 py-2"><span className="truncate font-mono text-xs">{link}</span><CopyButton text={link} /></div>
              </div>
              <div className="flex flex-col justify-between gap-4">
                <ShareButtons url={link} text={t('referral.shareText')} />
                <div className="rounded-2xl border border-profit/25 bg-profit/5 p-4">
                  <div className="flex items-center justify-between"><span className="text-sm text-sand-300">{t('dash.referralWallet')}</span><span className="font-display text-2xl font-bold"><Money usd={s.walletBalance} /></span></div>
                  {!s.eligibleToTransfer && s.eligibilityReason && <p className="mt-2 text-xs text-gold-300">{s.eligibilityReason}</p>}
                  <button className="btn-gold btn-sm mt-3" disabled={!s.eligibleToTransfer || !s.transferable} onClick={() => setTransfer(true)}><ArrowRightLeft className="h-4 w-4" />{t('referral.transferToAvailable')}</button>
                </div>
              </div>
            </section>

            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <StatCard icon={Users} label={t('referral.total')} value={s.total ?? 0} />
              <StatCard icon={Users} tone="green" label={t('referral.successful')} value={s.qualified ?? 0} />
              <StatCard icon={Users} tone="blue" label={t('referral.pending')} value={s.pending ?? 0} />
              <StatCard icon={Gift} label={t('referral.earned')} value={<Money usd={s.earned} />} />
            </div>

            <div className="flex justify-end"><Tabs tabs={RANGES.map((r) => ({ ...r, label: t(r.label) }))} value={range} onChange={setRange} /></div>
            <div className="grid gap-5 lg:grid-cols-3">
              <WidgetCard title={t('referral.monthly')}><Bars money={false} data={data.charts?.monthly} series={[{ key: 'signups', name: t('referral.signups') }]} /></WidgetCard>
              <WidgetCard title={t('referral.qualified')}><Bars money={false} data={data.charts?.qualified} series={[{ key: 'qualified', name: t('referral.qualifiedShort'), color: '#3ecf8e' }]} /></WidgetCard>
              <WidgetCard title={t('referral.bonuses')}><AreaTrend data={data.charts?.bonuses} series={[{ key: 'amount', name: t('referral.bonusesShort') }]} /></WidgetCard>
            </div>

            <WidgetCard title={t('referral.yours')} action={<Link to="/dashboard/referrals/history" className="text-sm font-bold text-gold-400">{t('nav.referralHistory')}</Link>}>
              {!data.referrals?.length ? <p className="py-6 text-center text-sm text-sand-500">{t('referral.none')}</p> : (
                <div className="overflow-x-auto"><table className="table-base"><thead><tr><th>{t('referral.member')}</th><th>{t('referral.joined')}</th><th>{t('referral.status')}</th><th>{t('referral.explanation')}</th></tr></thead>
                  <tbody>{data.referrals.map((r) => <tr key={r._id}><td>@{r.username}</td><td>{formatDate(r.joinedAt, i18n.language)}</td><td><StatusBadge status={r.status} /></td><td className="whitespace-normal text-xs text-sand-400">{r.explanation}</td></tr>)}</tbody></table></div>
              )}
            </WidgetCard>
          </div>
        )}
      </AsyncBlock>
      {data && <TransferModal open={transfer} onClose={() => setTransfer(false)} stats={s} onDone={reload} />}
    </div>
  );
}
