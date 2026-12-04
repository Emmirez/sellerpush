import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowDownToLine, BadgeCheck, BadgeDollarSign, Banknote, Bitcoin, CheckCircle2, Clock, Globe2, Landmark, Wallet } from 'lucide-react';
import { api } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { useAuth } from '../../../context/AuthContext.jsx';
import { PageHeader, KV } from '../../../components/ui/Misc.jsx';
import { AsyncBlock, Spinner } from '../../../components/ui/States.jsx';
import { Input, Select } from '../../../components/ui/Field.jsx';
import Money from '../../../components/ui/Money.jsx';
import SecurityConfirm, { securityReady } from '../../../components/ui/SecurityConfirm.jsx';
import { cn } from '../../../utils/format.js';
import WithdrawHelp from '../../../components/money/WithdrawHelp.jsx';

const ICON = { local_bank: Landmark, international_bank: Globe2, crypto: Bitcoin, paypal: Banknote };
/** Method logo (official image file set by admin) with the type icon as fallback. */
function MethodMark({ m }) {
  const [broken, setBroken] = useState(false);
  const Icon = ICON[m.type] || Wallet;
    if (m.logo && !broken) return <span className="flex h-12 items-center"><img src={m.logo} alt="" className="h-11 w-auto max-w-[180px] object-contain" onError={() => setBroken(true)} /></span>;
   return <span className="flex h-12 items-center"><Icon className="h-8 w-8 text-gold-400" /></span>; 
}
const newKey = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);

/** Manual withdrawal (spec §14): method → currency → destination → amount → exact fees → password + 2FA → funds reserved. */
export default function WithdrawPage() {
  const { t } = useTranslation();
  const { user, restricted } = useAuth();
  const { data, loading, error, reload } = useApi(() => api.get('/withdrawals/options'), []);
  const [method, setMethod] = useState(null);
  const [currency, setCurrency] = useState('');
  const [network, setNetwork] = useState('');
  const [dest, setDest] = useState({});
  const [amount, setAmount] = useState('');
  const [quote, setQuote] = useState(null);
  const [sec, setSec] = useState({});
  const [busy, setBusy] = useState(false);
  const [quoting, setQuoting] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState(null);
  const idem = useRef(newKey());
  const detailsRef = useRef(null);
  const summaryRef = useRef(null);
  // Smoothly bring a section into view (below the fixed header) once React has rendered it.
  // onlyIfHidden: skip when it's already fully on screen (e.g. the sticky summary beside the form on desktop).
  const scrollToRef = (ref, { onlyIfHidden = false } = {}) => setTimeout(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (onlyIfHidden && r.top >= 90 && r.bottom <= window.innerHeight) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 80);
  const pickMethod = (m) => { setMethod(m); scrollToRef(detailsRef); };

  const methods = data?.methods || [];
  const n = Number(amount);

  useEffect(() => { setQuote(null); }, [method, currency, amount]);
  useEffect(() => { if (method) { setCurrency(method.currencies?.includes('USD') ? 'USD' : method.currencies?.[0] || 'USD'); setNetwork(method.networks?.[0] || ''); setDest({}); } }, [method]);

  const fieldsOk = useMemo(() => (method?.fields || []).every((f) => !f.required || (dest[f.key] || '').trim()), [method, dest]);

   const getQuote = async () => {
    setErr(''); setQuoting(true);
    // Short minimum delay so members see the fee being worked out before the summary appears.
    const wait = new Promise((r) => setTimeout(r, 1100));
    try { const [q] = await Promise.all([api.post('/withdrawals/quote', { methodId: method._id, currency, amount: n }), wait]); setQuote(q); scrollToRef(summaryRef, { onlyIfHidden: true }); }
    catch (e) { await wait; setErr(e.message); }
    finally { setQuoting(false); }
  };

  const submit = async () => {
    setBusy(true); setErr('');
    try {
      const res = await api.post('/withdrawals', { methodId: method._id, currency, network: network || undefined, amount: n, destination: dest, acceptedFee: quote.fee, idempotencyKey: idem.current, ...sec });
      setDone(res.withdrawal);
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  if (user?.kycStatus !== 'verified') {
    return (
      <div>
        <PageHeader icon={ArrowDownToLine} title={t('money.withdrawTitle')} />
        <div className="card card-pad mx-auto max-w-xl text-center">
          <BadgeCheck className="mx-auto h-12 w-12 text-gold-400" />
          <h2 className="mt-3 text-2xl font-bold">{t('money.kycRequired')}</h2>
          <p className="mt-2 text-sm text-sand-400">{t('withdraw.kycText')}</p>
          <Link to="/dashboard/verification" className="btn-gold mt-5">{t('nav.verification')}</Link>
        </div>
      </div>
    );
  }

  if (data?.depositRequired) {
    return (
      <div>
        <PageHeader icon={ArrowDownToLine} title={t('money.withdrawTitle')} />
        <div className="card card-pad mx-auto max-w-xl text-center">
          <BadgeDollarSign className="mx-auto h-12 w-12 text-gold-400" />
          <h2 className="mt-3 text-2xl font-bold">{t('withdraw.depositRequiredTitle')}</h2>
          <p className="mt-2 text-sm text-sand-400">{t('withdraw.depositRequiredText')}</p>
          <Link to="/dashboard/deposit" className="btn-gold mt-5">{t('nav.addFunds')}</Link>
        </div>
      </div>
    );
  }

  if (done) {
    return (
      <div className="card card-pad mx-auto max-w-lg text-center">
        <CheckCircle2 className="mx-auto h-14 w-14 text-profit" />
        <h2 className="mt-3 text-3xl font-bold">{t('withdraw.submitted')}</h2>
        <p className="mt-2 text-sm text-sand-400">{t('withdraw.submittedText', { reference: done.reference })}</p>
        <div className="mt-5 flex justify-center gap-2"><Link to="/dashboard/withdrawals" className="btn-gold">{t('nav.withdrawalHistory')}</Link><button className="btn-outline" onClick={() => { setDone(null); setAmount(''); setSec({}); idem.current = newKey(); reload(); }}>{t('withdraw.newWithdrawal')}</button></div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader icon={ArrowDownToLine} title={t('money.withdrawTitle')} subtitle={t('withdraw.subtitle')} />
      {restricted('block_withdrawals') && <p className="mb-4 rounded-2xl bg-loss/10 p-4 text-sm text-loss">{t('withdraw.restricted')}</p>}
      <AsyncBlock loading={loading} error={error} onRetry={reload} empty={!methods.length} emptyProps={{ title: t('withdraw.noMethods') }}>
        <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
          <div className="space-y-5">
            <section className="card card-pad">
              <h3 className="mb-3 text-lg font-bold">1. {t('money.method')}</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                {methods.map((m) => {
                  
                  return (
                   <button key={m._id} onClick={() => pickMethod(m)}  className={cn('rounded-2xl border p-4 text-start transition', method?._id === m._id ? 'border-gold-400 bg-gold-500/10' : 'border-white/10 bg-ink-900 hover:border-gold-500/40')}>
                      <MethodMark m={m} /><p className="mt-2 font-bold">{m.name}</p>
                      <p className="flex items-center gap-1 text-xs text-sand-500"><Clock className="h-3 w-3" />{m.processingTime}</p>
                    </button>
                  );
                })}
              </div>
            </section>
            {method && (
                          <section ref={detailsRef} className="card card-pad scroll-mt-28 space-y-4">
                <h3 className="text-lg font-bold">2. {t('money.currency')} & {t('money.destination')}</h3>  
                <div className="grid gap-3 sm:grid-cols-2">
                  <Select label={t('money.currency')} value={currency} onChange={(e) => setCurrency(e.target.value)} options={(method.currencies || []).map((c) => ({ value: c, label: c }))} />
                  {method.networks?.length > 0 && <Select label={t('withdraw.network')} value={network} onChange={(e) => setNetwork(e.target.value)} options={method.networks.map((c) => ({ value: c, label: c }))} />}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {(method.fields || []).map((f) => <Input key={f.key} label={f.label + (f.required ? '' : ` ${t('withdraw.optional')}`)} value={dest[f.key] || ''} onChange={(e) => setDest({ ...dest, [f.key]: e.target.value })} />)}
                </div>
                <h3 className="pt-2 text-lg font-bold">3. {t('common.amount')}</h3>
                <div className="flex items-center justify-between rounded-2xl bg-ink-900 p-3 text-sm"><span className="text-sand-400">{t('dash.availableBalance')}</span><span className="font-bold"><Money usd={data.available} /></span></div>
                <Input label={t('invest.amountUsd')} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))}
                  hint={t('withdraw.limits', { min: method.minAmount ? `$${method.minAmount}` : '—', max: method.maxAmount ? `$${method.maxAmount}` : t('withdraw.noMax') })} error={n > data.available ? t('money.insufficient') : undefined} />
                  <button className="btn-outline w-full" disabled={!n || n > data.available || !fieldsOk || quoting} onClick={getQuote}>{quoting && <Spinner className="h-4 w-4 text-current" />}{t('withdraw.calculateFees')}</button>
              </section>
            )}
          </div>
          <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
                   <section ref={summaryRef} className="card card-pad scroll-mt-28">
              <h3 className="text-lg font-bold">{t('withdraw.summary')}</h3>
              {quote ? (
                <>
                  <KV label={t('common.amount')}><Money usd={quote.amountUsd} /></KV>
                  <KV label={t('common.fee')}><Money usd={quote.fee} /> <span className="text-xs text-sand-500">({quote.feeMode === 'added' ? t('withdraw.feeAdded') : t('withdraw.feeDeducted')})</span></KV>
                  <KV label={t('withdraw.reservedFromBalance')}><Money usd={quote.totalDebitUsd} /></KV>
                  <KV label={t('money.youReceive')}><span className="text-gold-300"><Money usd={quote.netUsd} /></span></KV>
                  {quote.estimateLocal && <KV label={t('withdraw.estimateIn', { currency })}>{Number(quote.estimateLocal).toLocaleString()} {currency}</KV>}
                  <p className="mt-2 text-xs text-sand-500">{t('withdraw.rateNote')}</p>
                  <div className="mt-4"><SecurityConfirm value={sec} onChange={setSec} /></div>
                  {err && <p className="mt-2 text-sm text-loss">{err}</p>}
                  <button className="btn-gold mt-4 w-full py-3.5" disabled={busy || !securityReady(sec) || restricted('block_withdrawals')} onClick={submit}>{busy && <Spinner className="h-4 w-4 text-current" />}{t('common.confirm')}</button>
                </>
                ) : <p className="mt-2 text-sm text-sand-500">{t('withdraw.chooseFirst')}{err && <span className="mt-2 block text-loss">{err}</span>}</p>}
            </section>
            <WithdrawHelp />   
          </aside>
        </div>
      </AsyncBlock>
    </div>
  );
}
