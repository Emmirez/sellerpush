import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FileText, Flag, Paperclip, Undo2, XCircle } from 'lucide-react';
import Drawer from '../ui/Drawer.jsx';
import Money from '../ui/Money.jsx';
import StatusBadge from '../ui/StatusBadge.jsx';
import ConfirmDialog from '../ui/ConfirmDialog.jsx';
import { CopyButton, KV } from '../ui/Misc.jsx';
import { AsyncBlock } from '../ui/States.jsx';
import { Textarea } from '../ui/Field.jsx';
import DisputeModal from '../support/DisputeModal.jsx';
import DepositEvidenceModal from '../money/DepositEvidenceModal.jsx';
import { api } from '../../api/client.js';
import { useApi } from '../../hooks/useApi.js';
import { useToast } from '../../context/ToastContext.jsx';
import { formatDate, formatDateTime, formatPct } from '../../utils/format.js';
import { kindLabel, txTitle } from '../money/txMeta.js';

/** Side panel with full transaction / investment details (spec §24). No public links. */
export default function TransactionDetail({ id, kind, onClose, onChanged }) {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const isInv = kind === 'investment';
  const { data, loading, error, reload } = useApi(() => (id ? api.get(isInv ? `/investments/${id}` : `/transactions/${id}`) : Promise.resolve(null)), [id, isInv]);
  const [dispute, setDispute] = useState(false);
  const [evidence, setEvidence] = useState(false);
  const [cancel, setCancel] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const r = isInv ? data?.investment : data?.transaction;
  const lang = i18n.language;

  const doCancel = async () => {
    setBusy(true);
    try {
      const path = isInv ? `/investments/${id}/cancel` : r.kind === 'deposit' ? `/deposits/${id}/cancel` : `/withdrawals/${id}/cancel`;
      const res = await api.post(path, { reason });
      toast.success(res.message || t('history.done'));
      setCancel(false); reload(); onChanged?.();
    } catch (e) { toast.error(e); } finally { setBusy(false); }
  };

  const canCancelTx = r && ((r.kind === 'deposit' && ['initiated', 'awaiting_payment'].includes(r.status)) || (r.kind === 'withdrawal' && ['pending', 'under_review'].includes(r.status)));
  const inCooling = isInv && r && r.status === 'active' && Date.now() - new Date(r.createdAt).getTime() < 48 * 3600000;
  const canRequestCancel = isInv && r && r.status === 'active' && !inCooling;

  return (
    <Drawer open={!!id} onClose={onClose} side="end" width="w-full max-w-lg" title={<span className="font-display text-xl font-bold">{t('common.details')}</span>}>
      <div className="px-5 pb-8">
        <AsyncBlock loading={loading} error={error} onRetry={reload} empty={!r}>
          {r && (
            <>
              <div className="rounded-3xl border border-gold-500/20 bg-ink-800 p-5 text-center">
                <p className="text-sm text-sand-400">{isInv ? r.campaignName : txTitle(r)}</p>
                <p className="mt-1 font-display text-4xl font-bold"><Money usd={isInv ? r.principal : r.amountUsd} stacked localClassName="text-base" /></p>
                <div className="mt-2 flex items-center justify-center gap-2"><StatusBadge status={r.status} /></div>
                <div className="mt-2 flex items-center justify-center gap-1 font-mono text-xs text-sand-400">{r.reference}<CopyButton text={r.reference} /></div>
              </div>

              <div className="mt-5">
                {isInv ? (
                  <>
                    <KV label={t('history.investmentDate')}>{formatDateTime(r.createdAt, lang)}</KV>
                    <KV label={t('history.startDate')}>{formatDate(r.startDate, lang)}</KV>
                    <KV label={t('history.duration')}>{t('history.days', { count: r.durationDays })}</KV>
                    <KV label={t('history.expectedReturn')}>{formatPct(r.returnPct, lang)}{' '}{r.returnType === 'daily' ? t('history.perDay') : t('history.flat')}</KV>
                    <KV label={t('history.expectedProfit')}><Money usd={r.expectedProfit} /></KV>
                    <KV label={t('history.totalPayout')}><Money usd={r.expectedPayout} /></KV>
                    <KV label={t('history.maturityDate')}>{formatDate(r.maturityDate, lang)}</KV>
                    <KV label={t('history.currencyUsd')}>{r.currency || 'USD'} · <Money usd={r.principal} /></KV>
                    {r.fee > 0 && <KV label={t('history.fee')}><Money usd={r.fee} /></KV>}
                    {r.settlement && (
                      <div className="mt-4 rounded-2xl border border-profit/25 bg-profit/5 p-4">
                        <p className="mb-2 text-sm font-bold text-profit">{t('history.settlementActual')}</p>
                        <KV label={t('history.principalReturned')}><Money usd={r.settlement.principalPaid} /></KV>
                        <KV label={t('history.profitPaid')}><Money usd={r.settlement.profitPaid} /></KV>
                        <KV label={t('history.outstanding')}><Money usd={r.settlement.outstanding} /></KV>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <KV label={t('history.type')}>{kindLabel(r.kind, r.direction, r.meta)}</KV>
                    <KV label={t('history.dateTime')}>{formatDateTime(r.createdAt, lang)}</KV>
                    <KV label={t('history.originalAmount')}>{r.originalAmount != null ? `${Number(r.originalAmount).toLocaleString()} ${r.originalCurrency}` : '—'}</KV>
                    <KV label={t('history.usdEquivalent')}><Money usd={r.amountUsd} /></KV>
                    <KV label={t('history.exchangeRate')}>{r.fx?.rate ? `1 USD = ${r.fx.rate} ${r.originalCurrency}` : '—'}</KV>
                    <KV label={t('history.rateTimestamp')}>{r.fx?.at ? formatDateTime(r.fx.at, lang) : '—'}</KV>
                    <KV label={t('history.fees')}><Money usd={r.feeUsd} /></KV>
                    <KV label={r.kind === 'withdrawal' || r.kind === 'transfer_out' ? t('history.finalPaid') : t('history.finalReceived')}><Money usd={r.netUsd ?? r.amountUsd} /></KV>
                    {r.meta?.counterpartyUsername && <KV label={r.kind === 'transfer_out' ? t('history.recipient') : t('history.sender')}>@{r.meta.counterpartyUsername}</KV>}
                    {r.meta?.campaignName && <KV label={t('history.campaign')}>{r.meta.campaignName}</KV>}
                    {r.meta?.methodName && <KV label={t('history.method')}>{r.meta.methodName}</KV>}
                    {r.paymentReference && <KV label={t('history.paymentReference')}>{r.paymentReference}</KV>}
                    {r.rejectionReason && <KV label={t('history.reason')}>{r.rejectionReason}</KV>}
                  </>
                )}
              </div>

              {r.notes?.length > 0 && (
                <div className="mt-5"><p className="mb-2 text-sm font-bold">{t('history.processingNotes')}</p>
                  <ul className="space-y-2">{r.notes.map((n, i) => <li key={i} className="rounded-xl bg-ink-800 p-3 text-sm"><p>{n.text}</p><p className="mt-1 text-[11px] text-sand-500">{formatDateTime(n.at, lang)}</p></li>)}</ul></div>
              )}
              {r.evidence?.length > 0 && (
                <div className="mt-5"><p className="mb-2 text-sm font-bold">{t('history.evidence')}</p>
                  <ul className="space-y-1.5">{r.evidence.map((e) => <li key={e.id}><a href={e.url} target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-xl bg-ink-800 px-3 py-2 text-sm hover:text-gold-300"><FileText className="h-4 w-4" />{e.name}</a></li>)}</ul></div>
              )}
              {isInv && data.agreement && (
                <details className="mt-5 rounded-2xl border border-white/10 p-4">
                  <summary className="cursor-pointer font-bold">{t('history.acceptedAgreement', { version: data.agreement.version, date: formatDateTime(data.agreement.acceptedAt, lang) })}</summary>
                  <div className="mt-3 max-h-72 overflow-y-auto whitespace-pre-line text-xs text-sand-300">{data.agreement.text}</div>
                </details>
              )}

              <div className="mt-6 flex flex-wrap gap-2">
                {r.kind === 'deposit' && ['initiated', 'awaiting_payment'].includes(r.status) && <button className="btn-gold btn-sm" onClick={() => setEvidence(true)}><Paperclip className="h-4 w-4" />{t('money.uploadEvidence')}</button>}
                {canCancelTx && <button className="btn-outline btn-sm" onClick={() => setCancel(true)}><XCircle className="h-4 w-4" />{t('common.cancel')}</button>}
                {inCooling && <button className="btn-outline btn-sm" onClick={() => setCancel(true)}><Undo2 className="h-4 w-4" />{t('campaign.cancelInvestment')}</button>}
                {canRequestCancel && <button className="btn-outline btn-sm" onClick={() => setCancel(true)}><Undo2 className="h-4 w-4" />{t('campaign.requestCancellation')}</button>}
                <button className="btn-ghost btn-sm" onClick={() => setDispute(true)}><Flag className="h-4 w-4" />{t('money.reportTransaction')}</button>
              </div>
            </>
          )}
        </AsyncBlock>
      </div>
      <DisputeModal open={dispute} onClose={() => setDispute(false)} transaction={r} />
      <DepositEvidenceModal open={evidence} onClose={() => setEvidence(false)} deposit={r} onDone={() => { reload(); onChanged?.(); }} />
      <ConfirmDialog open={cancel} onClose={() => setCancel(false)} onConfirm={doCancel} busy={busy} danger
        title={inCooling ? t('campaign.cancelInvestment') : canRequestCancel ? t('campaign.requestCancellation') : t('common.cancel')}
        message={inCooling ? t('history.coolingMessage')
          : canRequestCancel ? t('history.reviewMessage') : t('history.cancelMessage')}>
        {canRequestCancel && <Textarea label={t('history.reason')} value={reason} onChange={(e) => setReason(e.target.value)} />}
      </ConfirmDialog>
    </Drawer>
  );
}
