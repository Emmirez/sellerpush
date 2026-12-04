import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, ChevronDown, Mail, Search, Send, Trash2, X, XCircle } from 'lucide-react';
import { api } from '../../../api/client.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { PageHeader, Avatar } from '../../../components/ui/Misc.jsx';
import { Spinner } from '../../../components/ui/States.jsx';
import { Checkbox, Input, Textarea } from '../../../components/ui/Field.jsx';
import AdminActionModal from '../../../components/admin/AdminActionModal.jsx';
import { cn, formatDateTime, timeAgo } from '../../../utils/format.js';

const SUPPORT = 'support@sellerpushapp.co';

/** Quick-start wording; the admin can edit everything before sending. */
const TEMPLATES = [
  { label: 'KYC reminder', subject: 'Please complete your identity verification', message: 'Your SellerPush account is almost ready. To keep withdrawals available, please complete your identity verification (KYC) from Settings → Verification in your dashboard.\n\nIt only takes a few minutes, and our team reviews submissions as quickly as possible.' },
  { label: 'Deposit received', subject: 'Your deposit has been received', message: 'Good news: we have received your deposit and it has been credited to your SellerPush wallet.\n\nYou can see it under Transactions in your dashboard.' },
  { label: 'Withdrawal processed', subject: 'Your withdrawal has been processed', message: 'Your withdrawal request has been processed and the payment has been sent to your chosen payout method.\n\nDepending on your bank or provider, it may take a little time to arrive.' },
  { label: 'Push update', subject: 'An update on your push campaign', message: 'We have an update on a push campaign you backed. You can follow its sales, orders and stock in your dashboard under Seller tools.' },
  { label: 'Account notice', subject: 'Important information about your account', message: 'We are contacting you about your SellerPush account.\n\n' },
];

function MemberPicker({ value, onChange }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const box = useRef(null);

  useEffect(() => {
    if (!q.trim()) { setResults([]); return undefined; }
    setBusy(true);
    const id = setTimeout(() => {
      api.get(`/admin/members?q=${encodeURIComponent(q.trim())}&limit=8`).then((r) => setResults(r.items || [])).catch(() => setResults([])).finally(() => setBusy(false));
    }, 300);
    return () => clearTimeout(id);
  }, [q]);
  useEffect(() => {
    const close = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  if (value) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-gold-500/30 bg-gold-500/5 p-3">
        <Avatar src={value.avatarUrl} name={value.name} size={38} />
        <div className="min-w-0 flex-1"><p className="truncate font-bold">{value.name}</p><p className="truncate text-xs text-sand-400">@{value.username} · {value.email}</p></div>
        <button type="button" onClick={() => onChange(null)} className="rounded-lg p-1.5 text-sand-400 hover:bg-white/10 hover:text-sand-100" aria-label="Change member"><X className="h-4 w-4" /></button>
      </div>
    );
  }
  return (
    <div className="relative" ref={box}>
      <Input icon={Search} placeholder="Search by name, email, username or SellerPush ID" value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} autoComplete="off" />
      {open && q.trim() && (
        <div className="absolute inset-x-0 top-full z-20 mt-2 overflow-hidden rounded-2xl border border-gold-500/20 bg-ink-850 shadow-2xl">
          {busy ? <div className="grid place-items-center py-6"><Spinner className="h-5 w-5" /></div>
            : !results.length ? <p className="px-4 py-5 text-sm text-sand-500">No members found.</p>
              : results.map((m) => (
                <button key={m._id} type="button" onClick={() => { onChange(m); setQ(''); setOpen(false); }} className="flex w-full items-center gap-3 border-b border-white/5 px-4 py-2.5 text-start hover:bg-white/5">
                  <Avatar src={m.avatarUrl} name={m.name} size={32} />
                  <span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold">{m.name}</span><span className="block truncate text-xs text-sand-500">@{m.username} · {m.email}</span></span>
                </button>
              ))}
        </div>
      )}
    </div>
  );
}

function HistoryRow({ e, onDelete }) {
  const [open, setOpen] = useState(false);
  const ok = e.status === 'sent';
  return (
    <div className="rounded-2xl border border-white/10 bg-ink-900/60">
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-3 p-4 text-start">
        {ok ? <CheckCircle2 className="h-5 w-5 shrink-0 text-profit" /> : <XCircle className="h-5 w-5 shrink-0 text-loss" />}
        <span className="min-w-0 flex-1">
          <span className="block truncate font-bold">{e.subject}</span>
          <span className="block truncate text-xs text-sand-500">{e.member?.name || 'Member'} · {e.to} · {timeAgo(e.createdAt)}</span>
        </span>
        <ChevronDown className={cn('h-4 w-4 shrink-0 text-sand-500 transition', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="border-t border-white/5 px-4 pb-4 pt-3 text-sm">
          <p className="whitespace-pre-line text-sand-300">{e.message}</p>
          <p className="mt-3 text-xs text-sand-500">
            {ok ? 'Sent' : 'Failed'} {formatDateTime(e.createdAt)}{e.sentBy ? ` by ${e.sentBy}` : ''}{e.supportLine ? ' · support contact included' : ''}
            {!ok && e.error ? <span className="block text-loss">{e.error}</span> : null}
          </p>
          <button type="button" onClick={() => onDelete(e)} className="btn-ghost btn-sm mt-3 text-loss"><Trash2 className="h-4 w-4" />Delete from history</button>
        </div>
      )}
    </div>
  );
}

export default function AdminSendEmail() {
  const toast = useToast();
  const [member, setMember] = useState(null);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [supportLine, setSupportLine] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [history, setHistory] = useState({ items: null, page: 1, pages: 1 });
  const [removing, setRemoving] = useState(null);

  const loadHistory = useCallback((page = 1) => api.get(`/admin/member-emails?page=${page}&limit=20`)
    .then((r) => setHistory((h) => ({ items: page === 1 ? r.items : [...(h.items || []), ...r.items], page: r.page, pages: r.pages })))
    .catch(() => setHistory((h) => ({ ...h, items: h.items || [] }))), []);
  useEffect(() => { loadHistory(1); }, [loadHistory]);

  const firstName = (member?.name || '').trim().split(/\s+/)[0] || 'first name';
  const send = async () => {
    setErr('');
    if (!member) { setErr('Choose a member to email'); return; }
    if (!subject.trim() || !message.trim()) { setErr('Add a subject and a message'); return; }
    setBusy(true);
    try {
      const r = await api.post('/admin/member-emails', { memberId: member._id, subject, message, supportLine });
      toast.success(r.message || 'Email sent');
      setSubject(''); setMessage(''); setMember(null);
      loadHistory(1);
    } catch (e) { setErr(e.message); loadHistory(1); } finally { setBusy(false); }
  };

  return (
    <div>
      <PageHeader icon={Mail} title="Send email" subtitle="Email one member from your no-reply address. It arrives in your branded black-and-gold template." />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <section className="card card-pad space-y-5">
          <div>
            <p className="label">To *</p>
            <MemberPicker value={member} onChange={setMember} />
          </div>
          <div>
            <p className="label">Quick start (optional)</p>
            <div className="flex flex-wrap gap-2">
              {TEMPLATES.map((tp) => (
                <button key={tp.label} type="button" onClick={() => { setSubject(tp.subject); setMessage(tp.message); }} className="rounded-full border border-white/10 px-3 py-1.5 text-xs font-semibold text-sand-300 transition hover:border-gold-500/40 hover:text-gold-200">{tp.label}</button>
              ))}
            </div>
          </div>
          <div>
            <Input label="Subject *" placeholder="e.g. Your account update" maxLength={150} value={subject} onChange={(e) => setSubject(e.target.value)} />
            <p className="mt-1 text-end text-xs text-sand-500">{subject.length}/150</p>
          </div>
          <div>
            <Textarea label="Message *" rows={8} maxLength={5000} value={message} onChange={(e) => setMessage(e.target.value)}
              placeholder={'Write your message here.\n\nThe email starts with "Hello <first name>," and ends with your team signature automatically.'} />
            <p className="mt-1 text-end text-xs text-sand-500">{message.length}/5000</p>
          </div>
          <Checkbox checked={supportLine} onChange={setSupportLine} label={`Add "Need help? Contact us at ${SUPPORT} or open a live chat"`} />

          <div className="rounded-2xl border border-white/10 bg-ink-900/60 p-4 text-sm">
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-sand-500">Preview</p>
            <p className="font-bold text-sand-100">{subject || 'Subject'}</p>
            <div className="mt-2 space-y-3 text-sand-300">
              <p>Hello {firstName},</p>
              <p className="whitespace-pre-line">{message || 'Your message appears here.'}</p>
              {supportLine && <p>Need help? Contact us at <span className="text-gold-300">{SUPPORT}</span> or open a live chat from your dashboard.</p>}
              <p>Kind regards,<br />The SellerPush Team</p>
            </div>
            <p className="mt-3 text-xs text-sand-500">Sent from your no-reply address, so members can't reply to it.</p>
          </div>

          {err && <p className="text-sm text-loss" role="alert">{err}</p>}
          <button type="button" className="btn-gold w-full sm:w-auto" onClick={send} disabled={busy}>{busy ? <Spinner className="h-4 w-4 text-current" /> : <Send className="h-4 w-4" />}{busy ? 'Sending…' : 'Send email'}</button>
        </section>

        <section className="card card-pad h-fit">
          <h3 className="text-lg font-bold">Sent emails</h3>
          <div className="mt-4 space-y-3">
            {history.items === null ? <div className="grid place-items-center py-8"><Spinner className="h-5 w-5" /></div>
              : !history.items.length ? <p className="py-6 text-center text-sm text-sand-500">No emails sent yet.</p>
                : history.items.map((e) => <HistoryRow key={e._id} e={e} onDelete={setRemoving} />)}
            {history.page < history.pages && <button type="button" className="btn-ghost btn-sm w-full" onClick={() => loadHistory(history.page + 1)}>Load more</button>}
          </div>
        </section>
      </div>

      {removing && (
        <AdminActionModal open danger onClose={() => setRemoving(null)} title="Delete from history"
          description={`"${removing.subject}" will be removed from this list. The member already received it — this doesn't unsend it.`}
          method="del" endpoint={`/admin/member-emails/${removing._id}`} confirmLabel="Delete"
          onDone={() => setHistory((h) => ({ ...h, items: h.items.filter((x) => x._id !== removing._id) }))} />
      )}
    </div>
  );
}