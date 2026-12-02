import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Check, Copy, Headset, Mail, MessageCircle } from 'lucide-react';
import { api } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { Spinner } from '../ui/States.jsx';

const SUPPORT_EMAIL = 'support@sellerpushapp.co';

/** Withdraw page: reach Support for a payout method that isn't listed (live chat or email). */
export default function WithdrawHelp() {
  const { t } = useTranslation();
  const toast = useToast();
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const openChat = async () => {
    setBusy(true);
    try {
      const r = await api.post('/support/chats', { topic: 'withdrawal' });
      nav(`/dashboard/support?tab=chat&chat=${r.chat._id}`);
    } catch (e) { toast.error(e); setBusy(false); }
  };

  const copy = async () => {
    try { await navigator.clipboard.writeText(SUPPORT_EMAIL); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* clipboard blocked */ }
  };

  return (
    <section className="relative overflow-hidden rounded-3xl border border-gold-500/25 bg-gradient-to-br from-gold-500/[0.12] via-ink-800 to-ink-900 p-5 sm:p-6">
      <div className="pointer-events-none absolute -end-10 -top-10 h-36 w-36 rounded-full bg-gold-500/20 blur-3xl" />
      <div className="relative">
        <div className="flex items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-gold-500/30 bg-gold-500/15 text-gold-300"><Headset className="h-5 w-5" /></span>
          <div>
            <h3 className="text-lg font-bold">{t('withdrawHelp.title')}</h3>
            <p className="mt-1 text-sm text-sand-400">{t('withdrawHelp.text')}</p>
          </div>
        </div>

        <button type="button" onClick={openChat} disabled={busy} className="btn-gold mt-5 w-full">
          {busy ? <Spinner className="h-4 w-4 text-current" /> : <MessageCircle className="h-4 w-4" />}{t('withdrawHelp.chat')}
        </button>

        <div className="mt-3 flex items-center gap-2 rounded-2xl border border-white/10 bg-ink-900/70 p-1.5 ps-3">
          <Mail className="h-4 w-4 shrink-0 text-gold-400" />
          <a href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(t('withdrawHelp.emailSubject'))}`} className="min-w-0 flex-1 truncate text-sm font-semibold text-sand-100 hover:text-gold-300">{SUPPORT_EMAIL}</a>
          <button type="button" onClick={copy} aria-label={t('withdrawHelp.copy')} title={t('withdrawHelp.copy')} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/10 text-sand-300 transition hover:border-gold-500/40 hover:text-gold-300">
            {copied ? <Check className="h-4 w-4 text-profit" /> : <Copy className="h-4 w-4" />}
          </button>
        </div>
        <p className="mt-3 text-xs text-sand-500">{t('withdrawHelp.note')}</p>
      </div>
    </section>
  );
}