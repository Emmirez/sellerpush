import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeftRight, BadgeDollarSign, CheckCircle2, Search, UserCheck, X } from 'lucide-react';
import { api } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { useAuth } from '../../../context/AuthContext.jsx';
import { Avatar, KV, PageHeader } from '../../../components/ui/Misc.jsx';
import { Spinner } from '../../../components/ui/States.jsx';
import { Input } from '../../../components/ui/Field.jsx';
import Money from '../../../components/ui/Money.jsx';
import SecurityConfirm, { securityReady } from '../../../components/ui/SecurityConfirm.jsx';
import { countryName, flagEmoji } from '../../../data/countries.js';

const newKey = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);

/** Member-to-member transfer from available funds only (spec §16). */
export default function TransferPage() {
  const { t, i18n } = useTranslation();
  const { restricted } = useAuth();
  const { data: wallet, reload: reloadWallet } = useApi(() => api.get('/wallet'), []);
  const [q, setQ] = useState('');
  const [recipient, setRecipient] = useState(null);
  const [confirmed, setConfirmed] = useState(false);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [quote, setQuote] = useState(null);
  const [sec, setSec] = useState({});
  const [busy, setBusy] = useState(false);
  const [quoting, setQuoting] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState(null);
  const idem = useRef(newKey());
  const available = wallet?.wallet?.available || 0;
  const n = Number(amount);

  const find = async (e) => {
    e?.preventDefault();
    setErr(''); setRecipient(null); setConfirmed(false); setQuote(null);
    if (!q.trim()) return;
    setBusy(true);
    try { const r = await api.get('/transfers/recipient', { q: q.trim() }); setRecipient(r.recipient); } catch (e2) { setErr(e2.message); } finally { setBusy(false); }
  };

    const getQuote = async () => {
    setErr(''); setQuoting(true);
    const wait = new Promise((r) => setTimeout(r, 1100));
    try { const [q] = await Promise.all([api.post('/transfers/quote', { amount: n }), wait]); setQuote(q); }
    catch (e) { await wait; setErr(e.message); }
    finally { setQuoting(false); }
  };

  const send = async () => {
    setBusy(true); setErr('');
    try {
      const res = await api.post('/transfers', { recipientId: recipient._id, amount: n, note: note || undefined, acceptedFee: quote.fee, idempotencyKey: idem.current, ...sec });
      setDone(res.transfer); reloadWallet();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  if (done) {
    return (
      <div className="card card-pad mx-auto max-w-lg text-center">
        <CheckCircle2 className="mx-auto h-14 w-14 text-profit" />
        <h2 className="mt-3 text-3xl font-bold">{t('transfer.complete')}</h2>
        <p className="mt-2 text-sm text-sand-400"><Money usd={done.amountUsd} /> {t('transfer.sentTo', { username: recipient.username })} <span className="font-mono">{done.reference}</span></p>
        <div className="mt-5 flex justify-center gap-2"><Link to="/dashboard/transfers" className="btn-gold">{t('nav.transferHistory')}</Link>
          <button className="btn-outline" onClick={() => { setDone(null); setRecipient(null); setQ(''); setAmount(''); setSec({}); setQuote(null); idem.current = newKey(); }}>{t('transfer.newTransfer')}</button></div>
      </div>
    );
  }

  if (wallet?.depositRequired) {
    return (
      <div>
        <PageHeader icon={ArrowLeftRight} title={t('money.transferTitle')} />
        <div className="card card-pad mx-auto max-w-xl text-center">
          <BadgeDollarSign className="mx-auto h-12 w-12 text-gold-400" />
          <h2 className="mt-3 text-2xl font-bold">{t('transfer.depositRequiredTitle')}</h2>
          <p className="mt-2 text-sm text-sand-400">{t('transfer.depositRequiredText')}</p>
          <Link to="/dashboard/deposit" className="btn-gold mt-5">{t('nav.addFunds')}</Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader icon={ArrowLeftRight} title={t('money.transferTitle')} subtitle={t('transfer.subtitle')} /> 
      {restricted('block_transfers') && <p className="mb-4 rounded-2xl bg-loss/10 p-4 text-sm text-loss">{t('transfer.restricted')}</p>}
      <div className="mx-auto max-w-2xl space-y-5">
        <section className="card card-pad">
          <h3 className="mb-3 text-lg font-bold">1. {t('money.recipient')}</h3>
          <form onSubmit={find} className="flex gap-2">
            <Input className="flex-1" icon={Search} placeholder={t('money.recipientHint')} value={q} onChange={(e) => setQ(e.target.value)} />
            <button className="btn-gold" disabled={busy || !q.trim()}>{busy && !recipient ? <Spinner className="h-4 w-4 text-current" /> : t('money.findRecipient')}</button>
          </form>
          {recipient && (
            <div className={`mt-4 flex items-center gap-4 rounded-2xl border p-4 ${confirmed ? 'border-profit/40 bg-profit/5' : 'border-gold-500/30 bg-ink-900'}`}>
              <Avatar src={recipient.avatarUrl} name={recipient.name} size={52} />
              <div className="flex-1">
                <p className="text-lg font-bold">{recipient.name}</p>
                <p className="text-sm text-sand-400">@{recipient.username} · {t('transfer.idLabel', { id: recipient.sellerPushId })}</p>
                {recipient.country && <p className="text-xs text-sand-500">{flagEmoji(recipient.country)} {countryName(recipient.country, i18n.language)}</p>}
              </div>
              {confirmed ? <UserCheck className="h-6 w-6 text-profit" /> : (
                <div className="flex flex-col gap-2"><button className="btn-gold btn-sm" onClick={() => setConfirmed(true)}>{t('transfer.thisIsThem')}</button><button className="btn-ghost btn-sm" onClick={() => setRecipient(null)}><X className="h-4 w-4" /></button></div>
              )}
            </div>
          )}
        </section>

        {confirmed && (
          <section className="card card-pad space-y-4">
            <h3 className="text-lg font-bold">2. {t('common.amount')}</h3>
            <div className="flex justify-between rounded-2xl bg-ink-900 p-3 text-sm"><span className="text-sand-400">{t('dash.availableBalance')}</span><span className="font-bold"><Money usd={available} /></span></div>
            <Input label={t('invest.amountUsd')} inputMode="decimal" value={amount} onChange={(e) => { setAmount(e.target.value.replace(/[^\d.]/g, '')); setQuote(null); }} error={n > available ? t('money.insufficient') : undefined} />
            <Input label={t('transfer.note')} value={note} maxLength={140} onChange={(e) => setNote(e.target.value)} />
            {!quote ?<button className="btn-outline w-full" disabled={!n || n > available || quoting} onClick={getQuote}>{quoting && <Spinner className="h-4 w-4 text-current" />}{t('withdraw.calculateFees')}</button> : (
              <>
                <div className="rounded-2xl border border-white/10 p-4">
                  <KV label={t('common.amount')}><Money usd={quote.amountUsd} /></KV>
                  <KV label={t('common.fee')}><Money usd={quote.fee} /> <span className="text-xs text-sand-500">({quote.feeMode === 'added' ? t('withdraw.feeAdded') : t('withdraw.feeDeducted')})</span></KV>
                  <KV label={t('transfer.debitedFromYou')}><Money usd={quote.totalDebitUsd} /></KV>
                  <KV label={t('money.recipientGets')}><span className="text-gold-300"><Money usd={quote.netUsd} /></span></KV>
                </div>
                <SecurityConfirm value={sec} onChange={setSec} />
                <button className="btn-gold w-full py-3.5" disabled={busy || !securityReady(sec) || quote.totalDebitUsd > available} onClick={send}>{busy && <Spinner className="h-4 w-4 text-current" />}{t('transfer.send')} <Money usd={quote.amountUsd} localClassName="hidden" /></button>
              </>
            )}
          </section>
        )}
        {err && <p className="text-center text-sm text-loss" role="alert">{err}</p>}
      </div>
    </div>
  );
}
