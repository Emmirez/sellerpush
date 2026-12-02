import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, CheckCircle2, CircleDollarSign, FileSignature, Undo2, Wallet } from 'lucide-react';
import Modal from '../ui/Modal.jsx';
import Money from '../ui/Money.jsx';
import SecurityConfirm, { securityReady } from '../ui/SecurityConfirm.jsx';
import { Checkbox } from '../ui/Field.jsx';
import { KV } from '../ui/Misc.jsx';
import { Spinner } from '../ui/States.jsx';
import { api } from '../../api/client.js';
import { useCurrency } from '../../context/CurrencyContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { expectedProfit } from './campaignMath.js';
import { formatDate, formatPct } from '../../utils/format.js';

const newKey = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);

/** Investment flow (spec §11): balance → amount → quote → agreement → password + 2FA → confirm. */
export default function InvestModal({ campaign: c, open, onClose, onDone }) {
  const { t, i18n } = useTranslation();
  const { fmt } = useCurrency();
  const toast = useToast();
  const [step, setStep] = useState('amount');
  const [wallet, setWallet] = useState(null);
  const [amount, setAmount] = useState('');
  const [quote, setQuote] = useState(null);
  const [accepted, setAccepted] = useState(false);
  const [sec, setSec] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [errCode, setErrCode] = useState('');
  const [result, setResult] = useState(null);
  const idem = useRef(newKey());

  useEffect(() => {
    if (!open) return;
    setStep('amount'); setAmount(c ? String(c.minInvestment) : ''); setQuote(null); setAccepted(false); setSec({}); setError(''); setResult(null);
    idem.current = newKey();
    api.get('/wallet').then((r) => setWallet(r.wallet)).catch(() => setWallet(null));
  }, [open, c]);

  if (!c) return null;
  const n = Number(amount);
  const localProfit = expectedProfit(n, c);

  const getQuote = async () => {
    setError(''); setErrCode('');
    if (!Number.isFinite(n) || n < c.minInvestment) { setError(t('invest.minIs', { amount: fmt(c.minInvestment) })); return; }
    if (c.maxInvestment && n > c.maxInvestment) { setError(t('invest.maxIs', { amount: fmt(c.maxInvestment) })); return; }
    setBusy(true);
    try {
      const q = await api.post(`/campaigns/${c._id}/quote`, { amount: n });
      setQuote(q);
      setStep('review');
       } catch (err) { setError(err.message); setErrCode(err.code || ''); } finally { setBusy(false); }
  };

  const confirm = async () => {
    setBusy(true); setError('');
    try {
      const res = await api.post(`/campaigns/${c._id}/invest`, {
        amount: quote.amount, agreementVersion: quote.agreement.version, acceptedAgreement: true, idempotencyKey: idem.current, ...sec,
      });
      setResult(res.investment);
      setStep('done');
      onDone?.(res);
    } catch (err) {
      setError(err.message);
      if (err.code === 'QUOTE_CHANGED') { setStep('amount'); toast.info(t('invest.capacityChanged')); }
    } finally { setBusy(false); }
  };

  const footer = {
    amount: <><button className="btn-ghost" onClick={onClose}>{t('common.cancel')}</button><button className="btn-gold" onClick={getQuote} disabled={busy}>{busy && <Spinner className="h-4 w-4 text-current" />}{t('common.continue')}</button></>,
    review: <><button className="btn-ghost" onClick={() => setStep('amount')}>{t('common.back')}</button><button className="btn-gold" disabled={!accepted || quote?.insufficient} onClick={() => setStep('security')}>{t('common.continue')}</button></>,
    security: <><button className="btn-ghost" onClick={() => setStep('review')} disabled={busy}>{t('common.back')}</button><button className="btn-gold" onClick={confirm} disabled={busy || !securityReady(sec)}>{busy ? <Spinner className="h-4 w-4 text-current" /> : <CircleDollarSign className="h-5 w-5" />}{t('campaign.confirmInvestment')}</button></>,
    done: <button className="btn-gold" onClick={onClose}>{t('common.close')}</button>,
  }[step];

  return (
    <Modal open={open} onClose={busy ? undefined : onClose} title={step === 'done' ? t('invest.confirmed') : `${t('campaign.invest')}: ${c.name}`} size="lg" footer={footer}>
      {step === 'amount' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-2xl border border-gold-500/20 bg-ink-900 p-4">
            <span className="flex items-center gap-2 text-sm text-sand-300"><Wallet className="h-4 w-4 text-gold-400" />{t('dash.availableBalance')}</span>
            <span className="font-display text-2xl font-bold">{wallet ? <Money usd={wallet.available} /> : <Spinner />}</span>
          </div>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-xl bg-ink-900/60 p-3"><p className="text-sand-500">{t('campaign.minimum')}</p><p className="font-bold"><Money usd={c.minInvestment} /></p></div>
            <div className="rounded-xl bg-ink-900/60 p-3"><p className="text-sand-500">{t('campaign.maximum')}</p><p className="font-bold">{c.maxInvestment ? <Money usd={c.maxInvestment} /> : '—'}</p></div>
          </div>
          <div>
            <label className="label" htmlFor="inv-amount">{t('invest.amountUsd')}</label>
            <input id="inv-amount" className="input font-display text-2xl" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} />
            {wallet && n > wallet.available && <p className="mt-1 text-xs text-loss">{t('money.insufficient')}</p>}
          </div>
          <div className="rounded-2xl border border-dashed border-sky-500/30 p-4 text-sm">
            <KV label={t('dash.expectedProfit')}><Money usd={localProfit} /></KV>
            <KV label={t('campaign.expectedPayout')}><Money usd={n + localProfit} /></KV>
            <KV label={t('campaign.duration')}>{t('campaign.days', { count: c.durationDays })}</KV>
            <p className="mt-2 text-xs text-sand-500">{t('invest.estimateOnly')}</p>
          </div>
                  {error && (
            <p className="text-sm text-loss" role="alert">
              {error}
              {errCode === 'DEPOSIT_REQUIRED' && <> <Link to="/dashboard/deposit" className="font-semibold text-gold-300 underline">{t('nav.addFunds')}</Link></>}
            </p>
          )}
        </div>
      )}

      {step === 'review'  && quote && (
        <div className="space-y-4">
          {quote.adjusted && (
            <div className="flex gap-3 rounded-2xl border border-gold-500/30 bg-gold-500/10 p-4 text-sm">
              <AlertTriangle className="h-5 w-5 shrink-0 text-gold-400" /><p>{t('campaign.adjusted', { amount: fmt(quote.amount) })}</p>
            </div>
          )}
          <div className="rounded-2xl border border-white/5 bg-ink-900/60 p-4">
            <KV label={t('common.amount')}><Money usd={quote.amount} /></KV>
            <KV label={t('campaign.expectedReturn')}>{formatPct(quote.returnPct, i18n.language)} {quote.returnType === 'daily' ? t('invest.perDay') : t('invest.flat')}{quote.compounding ? ` ${t('invest.compounding')}` : ''}</KV>
            <KV label={t('dash.expectedProfit')}><Money usd={quote.expectedProfit} /></KV>
            <KV label={t('common.fee')}>{quote.fee?.amount ? <Money usd={quote.fee.amount} /> : '—'}{quote.fee?.amount ? <span className="ms-1 text-xs text-sand-500">({quote.fee.mode === 'added' ? t('invest.feeAdded') : t('invest.feeDeducted')})</span> : null}</KV>
            <KV label={t('campaign.expectedPayout')}><Money usd={quote.expectedPayout} /></KV>
            <KV label={t('invest.debited')}><Money usd={quote.totalDebit} /></KV>
            <KV label={t('invest.startDate')}>{formatDate(quote.startDate, i18n.language)}</KV>
            <KV label={t('campaign.maturityDate')}>{formatDate(quote.maturityDate, i18n.language)}</KV>
          </div>
          {quote.insufficient && <p className="text-sm text-loss">{t('money.insufficient')}. <Link to="/dashboard/deposit" className="underline">{t('nav.addFunds')}</Link></p>}
          <div>
            <p className="mb-2 flex items-center gap-2 font-bold"><FileSignature className="h-4 w-4 text-gold-400" />{t('campaign.agreement')} <span className="text-xs font-normal text-sand-500">v{quote.agreement.version}</span></p>
            <div className="max-h-64 overflow-y-auto whitespace-pre-line rounded-2xl border border-white/10 bg-ink-950 p-4 text-xs leading-relaxed text-sand-300">{quote.agreement.text}</div>
          </div>
          <p className="flex items-center gap-2 text-xs text-sand-400"><Undo2 className="h-4 w-4 text-profit" />{t('campaign.coolingOff')}</p>
          <Checkbox checked={accepted} onChange={setAccepted} label={t('campaign.acceptAgreement')} />
        </div>
      )}

      {step === 'security' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-gold-500/20 bg-ink-900 p-4 text-center">
            <p className="text-sm text-sand-400">{t('invest.youAreInvesting')}</p>
            <p className="font-display text-4xl font-bold text-gold-200"><Money usd={quote.amount} stacked localClassName="text-base" /></p>
            <p className="text-sm text-sand-400">{t('invest.inCampaign', { name: c.name })}</p>
          </div>
          <SecurityConfirm value={sec} onChange={setSec} />
          {error && <p className="text-sm text-loss" role="alert">{error}</p>}
        </div>
      )}

      {step === 'done' && result && (
        <div className="py-4 text-center">
          <CheckCircle2 className="mx-auto h-14 w-14 text-profit" />
          <p className="mt-3 text-lg font-bold">{t('invest.recorded')}</p>
          <p className="text-sm text-sand-400">{t('invest.reference')} <span className="font-mono text-sand-200">{result.reference}</span></p>
          <p className="mt-3 text-sm text-sand-400">{t('campaign.coolingOff')}</p>
          <Link to="/dashboard/investments" className="btn-outline mt-4" onClick={onClose}>{t('nav.campaignsHistory')}</Link>
        </div>
      )}
    </Modal>
  );
}
