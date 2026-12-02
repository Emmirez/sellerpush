import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import { AtSign, Check, CheckCircle2, ChevronLeft, Gift, LockKeyhole, Mail, Search, ShieldCheck, User, UserPlus, XCircle } from 'lucide-react';
import AuthLayout from '../../components/auth/AuthLayout.jsx';
import { Checkbox, Input, PasswordInput } from '../../components/ui/Field.jsx';
import { Spinner } from '../../components/ui/States.jsx';
import { api } from '../../api/client.js';
import { useDebounce } from '../../hooks/useDebounce.js';
import { countryOptions, flagEmoji } from '../../data/countries.js';
import { EMAIL_RE, USERNAME_RE, passwordIssues, passwordStrength } from '../../utils/validation.js';
import { cn } from '../../utils/format.js';

const QUESTIONS = [
  { key: 'market', q: 'auth.qMarket', opts: ['global', 'na', 'eu', 'africa', 'multi'] },
  { key: 'objective', q: 'auth.qObjective', opts: ['longTerm', 'volume', 'margin', 'distribution'] },
  { key: 'businessModel', q: 'auth.qModel', opts: ['b2b', 'fba', 'digital', 'all'], ns: 'model' },
  { key: 'budget', q: 'auth.qBudget', opts: ['lt5k', '5to10k', '10to50k', '50to100k', 'gt100k'] },
];
const TOTAL = 7;

function readRef(params) {
  const fromUrl = params.get('ref');
  try {
    if (fromUrl) { localStorage.setItem('sp_ref', JSON.stringify({ code: fromUrl, at: Date.now() })); return fromUrl; }
    const saved = JSON.parse(localStorage.getItem('sp_ref') || 'null');
    if (saved && Date.now() - saved.at < 30 * 86400000) return saved.code; // 30-day attribution window
  } catch { /* ignore */ }
  return '';
}

function OptionList({ options, value, onPick }) {
  return (
    <div className="space-y-2.5">
      {options.map((o, i) => (
        <motion.button key={o.value} type="button" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
          onClick={() => onPick(o.value)}
          className={cn('flex w-full items-center justify-between rounded-2xl border px-4 py-4 text-start font-semibold transition',
            value === o.value ? 'border-gold-400 bg-gold-500/10 text-gold-200' : 'border-white/10 bg-ink-800 hover:border-gold-500/40')}>
          <span>{o.label}</span>
          <span className={cn('grid h-6 w-6 place-items-center rounded-full border', value === o.value ? 'border-gold-400 bg-gold-400 text-ink-900' : 'border-white/20')}>
            {value === o.value && <Check className="h-4 w-4" />}
          </span>
        </motion.button>
      ))}
    </div>
  );
}

export default function RegisterPage() {
  const { t, i18n } = useTranslation();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [answers, setAnswers] = useState({});
  const [countryQ, setCountryQ] = useState('');
  const [currencies, setCurrencies] = useState([]);
  const [form, setForm] = useState({ name: '', username: '', email: '', password: '', confirm: '', referralCode: readRef(params), agree: false });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [uname, setUname] = useState({ state: 'idle' });
  const debouncedUsername = useDebounce(form.username, 400);

  useEffect(() => { api.get('/public/currencies').then((r) => setCurrencies(r.currencies || [])).catch(() => setCurrencies([])); }, []);

  useEffect(() => {
    if (!USERNAME_RE.test(debouncedUsername)) { setUname({ state: 'idle' }); return; }
    setUname({ state: 'checking' });
    api.get('/auth/username-available', { username: debouncedUsername })
      .then((r) => setUname({ state: r.available ? 'ok' : 'taken' }))
      .catch(() => setUname({ state: 'idle' }));
  }, [debouncedUsername]);

  const countries = useMemo(() => countryOptions(i18n.language), [i18n.language]);
  const filteredCountries = countries.filter((c) => c.label.toLowerCase().includes(countryQ.toLowerCase()));

  const go = (n) => { setDir(n > step ? 1 : -1); setStep(n); };
  const pick = (key, value) => { setAnswers((a) => ({ ...a, [key]: value })); setTimeout(() => go(step + 1), 180); };

  const validate = () => {
    const e = {};
    if (form.name.trim().length < 2) e.name = t('auth.enterName');
    if (!USERNAME_RE.test(form.username)) e.username = t('auth.usernameRules');
    else if (uname.state === 'taken') e.username = t('auth.usernameTaken');
    if (!EMAIL_RE.test(form.email)) e.email = t('auth.invalidEmail');
    if (passwordIssues(form.password).length) e.password = t('auth.passwordRules');
    if (form.confirm !== form.password) e.confirm = t('auth.passwordsMismatch');
    if (!form.agree) e.agree = t('auth.mustAccept');
    setErrors(e);
    return !Object.keys(e).length;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    if (!validate()) return;
    setBusy(true);
    try {
      await api.post('/auth/register', {
        name: form.name.trim(), username: form.username, email: form.email.trim(), password: form.password,
        country: answers.country, currency: answers.currency, language: i18n.language,
        referralCode: form.referralCode || undefined, acceptedTerms: true,
        onboarding: { market: answers.market, objective: answers.objective, businessModel: answers.businessModel, budget: answers.budget },
      });
      try { localStorage.removeItem('sp_ref'); } catch { /* ignore */ }
      nav(`/verify-email?email=${encodeURIComponent(form.email.trim())}`, { replace: true });
    } catch (err) {
      setErrors({ ...err.fields, form: err.message });
    } finally { setBusy(false); }
  };

  const strength = passwordStrength(form.password);

  const body = () => {
    if (step < 4) {
      const q = QUESTIONS[step];
      return (
        <>
          <h2 className="mb-5 text-center text-3xl font-bold">{t(q.q)}</h2>
          <OptionList value={answers[q.key]} onPick={(v) => pick(q.key, v)} options={q.opts.map((o) => ({ value: o, label: t(`options.${q.ns || q.key}.${o}`) }))} />
        </>
      );
    }
    if (step === 4) {
      return (
        <>
          <h2 className="mb-4 text-center text-3xl font-bold">{t('auth.qCountry')}</h2>
          <Input icon={Search} placeholder={t('common.search')} value={countryQ} onChange={(e) => setCountryQ(e.target.value)} />
          <div className="mt-3 max-h-80 space-y-1 overflow-y-auto pe-1">
            {filteredCountries.map((c) => (
              <button key={c.value} type="button" onClick={() => pick('country', c.value)}
                className={cn('flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start text-sm hover:bg-white/5', answers.country === c.value && 'bg-gold-500/10 text-gold-200')}>
                <span className="text-lg">{flagEmoji(c.value)}</span>{c.label}
              </button>
            ))}
          </div>
        </>
      );
    }
    if (step === 5) {
      return (
        <>
         <h2 className="mb-5 text-center text-3xl font-bold">{t('auth.qCurrency')}</h2> 
          {!currencies.length ? <div className="py-8 text-center"><Spinner /></div> : (
            <div className="grid max-h-96 grid-cols-2 gap-2 overflow-y-auto">
              {currencies.map((c) => (
                <button key={c.code} type="button" onClick={() => pick('currency', c.code)}
                  className={cn('rounded-2xl border px-3 py-3 text-start transition', answers.currency === c.code ? 'border-gold-400 bg-gold-500/10' : 'border-white/10 bg-ink-800 hover:border-gold-500/40')}>
                  <p className="font-display text-xl font-bold">{c.symbol} {c.code}</p>
                  <p className="truncate text-xs text-sand-500">{c.name}</p>
                </button>
              ))}
            </div>
          )}
        </>
      );
    }
    return (
      <form onSubmit={submit} className="space-y-4" noValidate>
      <h2 className="mb-1 text-center text-3xl font-bold">{t('auth.qAccount')}</h2>  
        <Input label={t('auth.fullName')} name="name" icon={User} autoComplete="name" value={form.name} error={errors.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <div>
          <Input label={t('auth.username')} name="username" icon={AtSign} autoComplete="username" value={form.username} error={errors.username} hint={t('auth.usernameRules')}
            onChange={(e) => setForm({ ...form, username: e.target.value.replace(/[^a-zA-Z0-9]/g, '').slice(0, 16) })} />
          {uname.state !== 'idle' && (
            <p className={cn('mt-1 flex items-center gap-1 text-xs font-semibold', uname.state === 'ok' ? 'text-profit' : uname.state === 'taken' ? 'text-loss' : 'text-sand-500')}>
              {uname.state === 'checking' ? <Spinner className="h-3 w-3" /> : uname.state === 'ok' ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
              {uname.state === 'ok' ? t('auth.usernameAvailable') : uname.state === 'taken' ? t('auth.usernameTaken') : t('common.loading')}
            </p>
          )}
        </div>
        <Input label={t('auth.email')} name="email" type="email" icon={Mail} autoComplete="email" value={form.email} error={errors.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <div>
          <PasswordInput label={t('common.password')} name="password" icon={LockKeyhole} autoComplete="new-password" value={form.password} error={errors.password} hint={t('auth.passwordRules')}
            onChange={(e) => setForm({ ...form, password: e.target.value })} />
          <div className="mt-2 grid grid-cols-4 gap-1">{[0, 1, 2, 3].map((i) => <span key={i} className={cn('h-1 rounded-full', i < strength ? ['bg-loss', 'bg-gold-600', 'bg-gold-400', 'bg-profit'][strength - 1] : 'bg-ink-600')} />)}</div>
        </div>
        <PasswordInput label={t('auth.confirmPassword')} name="confirm" icon={ShieldCheck} autoComplete="new-password" value={form.confirm} error={errors.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} />
        <Input label={t('auth.referralCode')} name="referralCode" icon={Gift} value={form.referralCode} error={errors.referralCode} onChange={(e) => setForm({ ...form, referralCode: e.target.value.trim() })} />
        <Checkbox checked={form.agree} onChange={(v) => setForm({ ...form, agree: v })} label={<>{t('auth.agreeTerms')} <Link to="/legal/terms" target="_blank" className="text-gold-300 underline">{t('auth.terms')}</Link> · <Link to="/legal/privacy" target="_blank" className="text-gold-300 underline">{t('auth.privacy')}</Link></>} />
        {errors.agree && <p className="text-xs text-loss">{errors.agree}</p>}
        {errors.form && <p className="rounded-xl bg-loss/10 px-3 py-2 text-sm text-loss" role="alert">{errors.form}</p>}
        <button className="btn-gold w-full py-3.5" data-busy-label={t('auth.creatingAccount')} disabled={busy}>{busy ? <Spinner className="h-4 w-4 text-current" /> : <UserPlus className="h-4 w-4" />}{t('auth.createAccount')}</button>
      </form>
    );
  };

  return (
     <AuthLayout icon={UserPlus} footer={<>{t('auth.haveAccount')}<Link to="/login" className="font-bold text-gold-300 hover:underline">{t('auth.login')}</Link></>}>
      <div className="mb-6 flex items-center gap-3">
        {step > 0 && <button onClick={() => go(step - 1)} className="rounded-xl p-2 hover:bg-white/5" aria-label={t('common.back')}><ChevronLeft className="h-5 w-5 rtl:rotate-180" /></button>}
        <div className="flex-1">
          <p className="mb-2 text-xs font-bold uppercase tracking-widest text-gold-400">{t('auth.stepOf', { step: step + 1, total: TOTAL })}</p>
          <div className="h-1.5 overflow-hidden rounded-full bg-ink-600">
            <motion.div className="h-full rounded-full bg-gradient-to-r from-gold-300 to-gold-500" animate={{ width: `${((step + 1) / TOTAL) * 100}%` }} />
          </div>
        </div>
      </div>
      <AnimatePresence mode="wait" custom={dir}>
        <motion.div key={step} custom={dir} initial={{ opacity: 0, x: 40 * dir }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 * dir }} transition={{ duration: 0.25 }}>
          {body()}
        </motion.div>
      </AnimatePresence>
    </AuthLayout>
  );
}
