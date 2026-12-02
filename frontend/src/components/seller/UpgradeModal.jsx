import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Check, Crown, Mail, MessageCircle, Wallet } from 'lucide-react';
import Modal from '../ui/Modal.jsx';
import Money from '../ui/Money.jsx';
import SecurityConfirm, { securityReady } from '../ui/SecurityConfirm.jsx';
import { Checkbox } from '../ui/Field.jsx';
import { api } from '../../api/client.js';
import { useApi } from '../../hooks/useApi.js';
import { AsyncBlock, Spinner } from '../ui/States.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { cn } from '../../utils/format.js';

/**
 * Upgrade to seller tools. Two ways:
 *  1. Self-serve: pick a plan → confirm → pay from available balance with password + 2FA (instant).
 *  2. Assisted (spec §19): contact Support; an administrator activates the plan.
 */
export default function UpgradeModal({ open, onClose, tool, onUpgraded }) {
  const { t } = useTranslation();
  const nav = useNavigate();
  const toast = useToast();
  const { data, loading, error, reload } = useApi(() => (open ? Promise.all([api.get('/seller-tools/plans'), api.get('/wallet'), api.get('/seller-tools/access')]) : Promise.resolve(null)), [open]);
  const [plan, setPlan] = useState(null);
  const [step, setStep] = useState('choose'); // choose | confirm
  const [sec, setSec] = useState({});
  const [autoRenew, setAutoRenew] = useState(false);
  const [busy, setBusy] = useState(false);

  const [plansRes, walletRes, accessRes] = data || [];
  const plans = plansRes?.plans || [];
  const wallet = walletRes?.wallet || walletRes || {};
  const spendable = Math.max(0, Number(wallet.available || 0) - Number(wallet.frozen || 0));
  const price = Number(plan?.priceUsd || 0);
  const enough = spendable >= price;
  const hasActive = !!accessRes?.access?.active;

  // Start fresh each time the popup opens.
  useEffect(() => { if (open) { setStep('choose'); setPlan(null); setSec({}); setAutoRenew(false); } }, [open]);

  const startChat = async () => {
    setBusy(true);
    try {
      const { chat } = await api.post('/support/chats', { topic: 'upgrade', meta: { planId: plan?._id, tool: tool?.key } });
      onClose();
      nav(`/dashboard/support?chat=${chat._id}`);
    } catch (err) { toast.error(err); } finally { setBusy(false); }
  };

  const pay = async () => {
    setBusy(true);
    try {
      const res = await api.post('/seller-tools/subscribe', { planId: plan._id, priceUsd: plan.priceUsd, autoRenew, ...sec });
      toast.success(t('seller.upgraded'));
      onUpgraded?.(res.access);
      onClose();
    } catch (err) {
      toast.error(err);
      if (err?.code === 'PRICE_CHANGED') { setStep('choose'); reload(); }
    } finally { setBusy(false); }
  };

  const footer = step === 'choose' ? (
    <>
      {plansRes?.supportEmail && <a className="btn-ghost" href={`mailto:${plansRes.supportEmail}?subject=${encodeURIComponent(t('seller.emailSubject', { plan: plan?.name || '' }))}`}><Mail className="h-4 w-4" />{t('seller.emailSupport')}</a>}
      <button className="btn-outline" disabled={!plan || busy} onClick={startChat}>{busy ? <Spinner className="h-4 w-4 text-current" /> : <MessageCircle className="h-4 w-4" />}{t('seller.contactSupport')}</button>
      <button className="btn-gold" disabled={!plan} onClick={() => setStep('confirm')}><Wallet className="h-4 w-4" />{t('seller.payFromWallet')}</button>
    </>
  ) : (
    <>
      <button className="btn-ghost" onClick={() => setStep('choose')} disabled={busy}>{t('common.back')}</button>
      <button className="btn-gold min-w-[12rem]" onClick={pay} disabled={busy || !enough || !securityReady(sec)} aria-busy={busy}>
        {busy ? <Spinner className="h-4 w-4 text-current" /> : <Crown className="h-4 w-4" />}{t('seller.upgradeNow')}
      </button>
    </>
  );

  return (
    <Modal open={open} onClose={() => !busy && onClose()} title={<span className="flex items-center gap-2"><Crown className="h-6 w-6 text-gold-400" />{step === 'confirm' ? t('seller.confirmTitle') : t('nav.upgrade')}</span>}
      subtitle={step === 'choose' ? t('seller.upgradeSub') : undefined} size="lg" footer={footer}>
      <AsyncBlock loading={loading} error={error} onRetry={reload} empty={!plans.length} emptyProps={{ title: t('seller.noPlans') }}>
        {step === 'choose' ? (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              {plans.map((p) => (
                <button key={p._id} onClick={() => setPlan(p)} className={cn('rounded-2xl border p-4 text-start transition', plan?._id === p._id ? 'border-gold-400 bg-gold-500/10' : 'border-white/10 bg-ink-900 hover:border-gold-500/40')}>
                  <p className="text-xs font-extrabold uppercase tracking-wider text-gold-400">{t(`seller.${p.period}`)}</p>
                  <p className="mt-2 font-display text-3xl font-bold"><Money usd={p.priceUsd} stacked localClassName="text-sm" /></p>
                  <p className="mt-1 text-xs text-sand-500">{t('seller.daysAccess', { count: p.durationDays })}</p>
                  {plan?._id === p._id && <Check className="mt-2 h-5 w-5 text-gold-300" />}
                </button>
              ))}
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-gold-500/25 bg-gold-500/5 p-4 text-sm">
                <p className="flex items-center gap-2 font-bold text-gold-200"><Wallet className="h-4 w-4" />{t('seller.payFromWallet')}</p>
                <p className="mt-1 text-sand-400">{t('seller.selfServeText')}</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-ink-900/60 p-4 text-sm">
                <p className="flex items-center gap-2 font-bold text-sand-100"><MessageCircle className="h-4 w-4 text-gold-400" />{t('seller.contactSupport')}</p>
                <p className="mt-1 text-sand-400">{t('seller.assistedText')}</p>
              </div>
            </div>
          </>
        ) : (
          <div className="space-y-4">
            <div className="divide-y divide-white/5 rounded-2xl border border-white/10 bg-ink-900/60 text-sm">
              <div className="flex items-center justify-between gap-3 p-4"><span className="text-sand-400">{t('seller.planLabel')}</span><span className="font-bold">{plan?.name} · {t('seller.daysAccess', { count: plan?.durationDays })}</span></div>
              <div className="flex items-center justify-between gap-3 p-4"><span className="text-sand-400">{t('seller.priceLabel')}</span><span className="font-bold"><Money usd={price} /></span></div>
              <div className="flex items-center justify-between gap-3 p-4"><span className="text-sand-400">{t('seller.balanceLabel')}</span><span className="font-bold"><Money usd={spendable} /></span></div>
              <div className="flex items-center justify-between gap-3 p-4"><span className="text-sand-400">{t('seller.afterLabel')}</span><span className={cn('font-bold', enough ? 'text-gold-200' : 'text-loss')}><Money usd={Math.max(0, spendable - price)} /></span></div>
            </div>
            {hasActive && <p className="rounded-2xl border border-sky-400/25 bg-sky-500/10 p-3 text-sm text-sky-100">{t('seller.extendNote')}</p>}
            {!enough ? (
              <div className="flex flex-col gap-3 rounded-2xl border border-loss/30 bg-loss/10 p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
                <p className="flex items-center gap-2 text-loss"><AlertTriangle className="h-4 w-4 shrink-0" />{t('seller.insufficient')}</p>
                <Link to="/dashboard/deposit" onClick={onClose} className="btn-gold btn-sm">{t('nav.addFunds')}</Link>
              </div>
            ) : (
              <>
                <Checkbox label={t('seller.autoRenewChoice')} checked={autoRenew} onChange={setAutoRenew} />
                <SecurityConfirm value={sec} onChange={setSec} />
              </>
            )}
          </div>
        )}
      </AsyncBlock>
    </Modal>
  );
}