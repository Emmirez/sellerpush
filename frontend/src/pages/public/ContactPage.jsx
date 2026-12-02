import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Clock, Copy, Check, Headset, Mail, MessageCircle, Send, User } from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import Header from '../../components/landing/Header.jsx';
import BackLink from '../../components/ui/BackLink.jsx';
import { Input, Select, Textarea } from '../../components/ui/Field.jsx';
import { Spinner } from '../../components/ui/States.jsx';
import { useSeo } from '../../hooks/useSeo.js';

export const SUPPORT_EMAIL = 'support@sellerpushapp.co';
const TOPICS = ['general', 'account', 'deposits', 'withdrawals', 'campaigns', 'partnership', 'press', 'other'];
const EMPTY = { name: '', email: '', topic: 'general', subject: '', message: '', website: '' };

/** Public contact page: the form emails the support inbox (Reply goes straight to the sender). */
export default function ContactPage() {
  const { t, i18n } = useTranslation();
  const { user, status } = useAuth();
  useSeo({ title: t('contact.seoTitle'), description: t('contact.subtitle') });
  const [f, setF] = useState(() => ({ ...EMPTY, name: user?.name || '', email: user?.email || '' }));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [sent, setSent] = useState(false);
  const [copied, setCopied] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const fe = {};
    if (f.name.trim().length < 2) fe.name = t('contact.errName');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim())) fe.email = t('contact.errEmail');
    if (f.subject.trim().length < 3) fe.subject = t('contact.errSubject');
    if (f.message.trim().length < 10) fe.message = t('contact.errMessage');
    setErrors(fe); setErr('');
    if (Object.keys(fe).length) return;
    setBusy(true);
    try {
      await api.post('/public/contact', { ...f, language: i18n.language });
      setSent(true);
    } catch (e2) {
      if (e2.fields && Object.keys(e2.fields).length) setErrors(e2.fields);
      setErr(e2.message);
    } finally { setBusy(false); }
  };

  const copy = async () => { try { await navigator.clipboard.writeText(SUPPORT_EMAIL); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* blocked */ } };

  return (
    <div>
      <Header />
      <main className="relative mx-auto max-w-6xl px-4 pb-24 pt-28 sm:px-6 sm:pt-32">
        <div className="pointer-events-none absolute start-1/2 top-24 h-[360px] w-[70%] -translate-x-1/2 rounded-full bg-gold-500/10 blur-[120px] rtl:translate-x-1/2" />
        <div className="relative">
          <BackLink to="/" className="mb-6">{t('nav.backToSite')}</BackLink>
          <p className="eyebrow mb-3">{t('contact.eyebrow')}</p>
          <h1 className="text-4xl font-extrabold leading-[1.05] sm:text-5xl">{t('contact.title')}</h1>
          <p className="mt-4 max-w-2xl text-base text-sand-400">{t('contact.subtitle')}</p>

          <div className="mt-10 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
            <section className="card card-pad">
              {sent ? (
                <div className="py-10 text-center">
                  <CheckCircle2 className="mx-auto h-14 w-14 text-profit" />
                  <h2 className="mt-4 text-2xl font-bold">{t('contact.sentTitle')}</h2>
                  <p className="mx-auto mt-2 max-w-md text-sm text-sand-400">{t('contact.sentText', { email: f.email })}</p>
                  <button type="button" className="btn-outline mt-6" onClick={() => { setSent(false); setF((x) => ({ ...EMPTY, name: x.name, email: x.email })); }}>{t('contact.another')}</button>
                </div>
              ) : (
                <form onSubmit={submit} noValidate className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Input label={t('contact.name')} name="name" icon={User} value={f.name} onChange={set('name')} error={errors.name} autoComplete="name" />
                    <Input label={t('contact.email')} name="email" type="email" icon={Mail} value={f.email} onChange={set('email')} error={errors.email} autoComplete="email" />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Select label={t('contact.topic')} name="topic" value={f.topic} onChange={set('topic')} options={TOPICS.map((v) => ({ value: v, label: t(`contact.t_${v}`) }))} />
                    <Input label={t('contact.subject')} name="subject" value={f.subject} onChange={set('subject')} error={errors.subject} maxLength={160} />
                  </div>
                  <Textarea label={t('contact.message')} name="message" rows={6} value={f.message} onChange={set('message')} error={errors.message} maxLength={5000} placeholder={t('contact.messagePlaceholder')} />
                  {/* Honeypot: hidden from people, bots fill it in. */}
                  <input type="text" name="website" value={f.website} onChange={set('website')} tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 opacity-0" />
                  <p className="text-xs text-sand-500">{t('contact.privacy')}</p>
                  {err && <p className="rounded-xl bg-loss/10 p-3 text-sm text-loss">{err}</p>}
                  <button className="btn-gold w-full py-3.5 sm:w-auto sm:px-8" data-busy-label={t('contact.sending')} disabled={busy}>
                    {busy ? <Spinner className="h-4 w-4 text-current" /> : <Send className="h-4 w-4 rtl:-scale-x-100" />}{t('contact.send')}
                  </button>
                </form>
              )}
            </section>

            <aside className="space-y-4">
              <section className="relative overflow-hidden rounded-3xl border border-gold-500/25 bg-gradient-to-br from-gold-500/[0.12] via-ink-800 to-ink-900 p-5 sm:p-6">
                <div className="pointer-events-none absolute -end-10 -top-10 h-36 w-36 rounded-full bg-gold-500/20 blur-3xl" />
                <div className="relative">
                  <span className="grid h-11 w-11 place-items-center rounded-2xl border border-gold-500/30 bg-gold-500/15 text-gold-300"><Mail className="h-5 w-5" /></span>
                  <h3 className="mt-4 text-lg font-bold">{t('contact.emailUs')}</h3>
                  <div className="mt-3 flex items-center gap-2 rounded-2xl border border-white/10 bg-ink-900/70 p-1.5 ps-3">
                    <a href={`mailto:${SUPPORT_EMAIL}`} className="min-w-0 flex-1 truncate text-sm font-semibold text-sand-100 hover:text-gold-300">{SUPPORT_EMAIL}</a>
                    <button type="button" onClick={copy} aria-label={t('contact.copy')} title={t('contact.copy')} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/10 text-sand-300 transition hover:border-gold-500/40 hover:text-gold-300">
                      {copied ? <Check className="h-4 w-4 text-profit" /> : <Copy className="h-4 w-4" />}
                    </button>
                  </div>
                  <p className="mt-3 flex items-center gap-2 text-xs text-sand-400"><Clock className="h-3.5 w-3.5 text-gold-400" />{t('contact.replyTime')}</p>
                </div>
              </section>

              <section className="card card-pad">
                <span className="grid h-11 w-11 place-items-center rounded-2xl border border-gold-500/30 bg-gold-500/10 text-gold-300"><Headset className="h-5 w-5" /></span>
                <h3 className="mt-4 text-lg font-bold">{t('contact.membersTitle')}</h3>
                <p className="mt-1 text-sm text-sand-400">{t('contact.membersText')}</p>
                <Link to={status === 'authed' ? '/dashboard/support' : '/login'} className="btn-outline mt-4 w-full"><MessageCircle className="h-4 w-4" />{t(status === 'authed' ? 'contact.openChat' : 'contact.signInChat')}</Link>
              </section>
            </aside>
          </div>
        </div>
      </main>
    </div>
  );
}