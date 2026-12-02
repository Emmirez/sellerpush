import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BadgeDollarSign, CheckCircle2, Headset, Info, MessageCircle, Paperclip, ShieldCheck } from 'lucide-react';
import { api } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { useAuth } from '../../../context/AuthContext.jsx';
import { PageHeader } from '../../../components/ui/Misc.jsx';
import { AsyncBlock, Spinner } from '../../../components/ui/States.jsx';
import { Input, Select } from '../../../components/ui/Field.jsx';
import StatusBadge from '../../../components/ui/StatusBadge.jsx';
import Money from '../../../components/ui/Money.jsx';
import DepositEvidenceModal from '../../../components/money/DepositEvidenceModal.jsx';
import Modal from '../../../components/ui/Modal.jsx';
import EscrowIntro from '../../../components/campaigns/EscrowIntro.jsx';
import { formatDateTime } from '../../../utils/format.js';

const STEPS = ['deposit.step1', 'deposit.step2', 'deposit.step3', 'deposit.step4', 'deposit.step5'];

export default function DepositPage() {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const nav = useNavigate();
  const { restricted } = useAuth();
  const { data, loading, error, reload } = useApi(() => api.get('/deposits/overview'), []);
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [busy, setBusy] = useState(false);
  const [evidenceFor, setEvidenceFor] = useState(null);
  const [escrowOpen, setEscrowOpen] = useState(false);

  const start = async () => {
    const n = Number(amount);
    if (!Number.isFinite(n) || n <= 0) { toast.error(t('deposit.enterAmount')); return; }
    if (minDeposit && currency === 'USD' && n < minDeposit) { toast.error(t('deposit.minIs', { amount: `$${minDeposit.toLocaleString()}` })); return; }
    setBusy(true);
    try {
      const res = await api.post('/deposits', { amount: n, currency });
      toast.success(t('deposit.started', { reference: res.deposit.reference }));
      nav(`/dashboard/support?chat=${res.chat._id}`);
    } catch (e) { toast.error(e); } finally { setBusy(false); }
  };

  const blocked = restricted('block_deposits');
  const minDeposit = Number(data?.minDeposit) || 0;

  return (
    <div>
    <PageHeader icon={BadgeDollarSign} title={t('money.addFundsTitle')} subtitle={t('money.assistedText')} />
      <button type="button" onClick={() => setEscrowOpen(true)} className="btn-outline btn-sm -mt-2 mb-6"><Info className="h-4 w-4" />{t('content.escrow.howLink')}</button>
      <Modal open={escrowOpen} onClose={() => setEscrowOpen(false)} size="xl">
        <EscrowIntro inModal onClose={() => setEscrowOpen(false)} />
      </Modal> 
      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <section className="card card-pad">
          <h2 className="flex items-center gap-2 text-2xl font-bold"><Headset className="h-5 w-5 text-gold-400" />{t('money.assistedTitle')}</h2>
          <ol className="mt-4 space-y-3">
            {STEPS.map((s, i) => (
              <li key={s} className="flex gap-3 text-sm text-sand-300">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-gold-500/40 font-display font-bold text-gold-300">{i + 1}</span>{t(s)}
              </li>
            ))}
          </ol>
          {data?.instructions && <div className="mt-5 whitespace-pre-line rounded-2xl border border-white/10 bg-ink-900/60 p-4 text-sm text-sand-300"><Info className="mb-1 h-4 w-4 text-gold-400" />{data.instructions}</div>}
          <p className="mt-4 flex gap-2 text-xs text-sand-500"><ShieldCheck className="h-4 w-4 shrink-0" />{t('deposit.notEscrow')}</p>
        </section>

        <section className="card card-pad">
          <h2 className="text-2xl font-bold">{t('money.startDeposit')}</h2>
          {blocked ? <p className="mt-3 rounded-xl bg-loss/10 p-3 text-sm text-loss">{t('deposit.restricted')}</p> : (
            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-[1fr_120px] gap-2">
                <Input label={t('deposit.plannedAmount')} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} />
                <Select label={t('money.currency')} value={currency} onChange={(e) => setCurrency(e.target.value)} options={(data?.currencies || [{ code: 'USD' }]).map((c) => ({ value: c.code, label: c.code }))} />
              </div>
            {minDeposit > 0 && <p className="text-sm font-semibold text-gold-300">{t('deposit.minIs', { amount: `$${minDeposit.toLocaleString()}` })}</p>}
              <p className="text-xs text-sand-500">{t('deposit.rateNote')}</p>
              <button className="btn-gold w-full py-3.5" onClick={start} disabled={busy}>{busy ? <Spinner className="h-4 w-4 text-current" /> : <MessageCircle className="h-5 w-5" />}{t('money.startDeposit')}</button>
            </div>
          )}
        </section>
      </div>

      <section className="mt-6">
        <div className="mb-3 flex items-center justify-between"><h3 className="text-xl font-bold">{t('deposit.inProgress')}</h3><Link to="/dashboard/deposits" className="text-sm font-bold text-gold-400">{t('nav.fundHistory')}</Link></div>
        <AsyncBlock loading={loading} error={error} onRetry={reload} empty={!data?.open?.length} emptyProps={{ icon: CheckCircle2, title: t('deposit.noneInProgress') }}>
          <div className="grid gap-3 md:grid-cols-2">
            {data?.open?.map((d) => (
              <div key={d._id} className="card p-4">
                <div className="flex items-center justify-between"><span className="font-mono text-xs text-sand-400">{d.reference}</span><StatusBadge status={d.status} /></div>
                <p className="mt-2 font-display text-2xl font-bold">{Number(d.originalAmount).toLocaleString()} {d.originalCurrency}</p>
                {d.originalCurrency !== 'USD' && d.amountUsd > 0 && <p className="text-xs text-sand-500">≈ <Money usd={d.amountUsd} /> {t('deposit.atTodaysRate')}</p>}
                <p className="text-xs text-sand-500">{formatDateTime(d.createdAt, i18n.language)}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {d.chatId && <Link to={`/dashboard/support?chat=${d.chatId}`} className="btn-outline btn-sm"><MessageCircle className="h-4 w-4" />{t('deposit.openChat')}</Link>}
                  {['initiated', 'awaiting_payment'].includes(d.status) && <button className="btn-gold btn-sm" onClick={() => setEvidenceFor(d)}><Paperclip className="h-4 w-4" />{t('money.uploadEvidence')}</button>}
                </div>
              </div>
            ))}
          </div>
        </AsyncBlock>
      </section>
      <DepositEvidenceModal open={!!evidenceFor} deposit={evidenceFor} onClose={() => setEvidenceFor(null)} onDone={reload} />
    </div>
  );
}
