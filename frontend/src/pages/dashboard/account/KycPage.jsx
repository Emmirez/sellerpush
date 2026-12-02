import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BadgeCheck, Clock, FileWarning, ShieldCheck } from 'lucide-react';
import { api, toFormData } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { useAuth } from '../../../context/AuthContext.jsx';
import { useToast } from '../../../context/ToastContext.jsx';
import { FileDrop, PageHeader } from '../../../components/ui/Misc.jsx';
import { AsyncBlock, Spinner } from '../../../components/ui/States.jsx';
import { Input, Select } from '../../../components/ui/Field.jsx';
import StatusBadge from '../../../components/ui/StatusBadge.jsx';
import { countryOptions } from '../../../data/countries.js';
import { formatDateTime } from '../../../utils/format.js';

const DOCS = [['national_id', 'kyc.docNationalId'], ['passport', 'kyc.docPassport'], ['drivers_licence', 'kyc.docLicence'], ['state_id', 'kyc.docStateId']];
const IMG = 'image/jpeg,image/png,image/webp';

/** Manual KYC (spec §21). No document expiry field; selfie is an uploaded photo, not live capture. */
export default function KycPage() {
  const { t, i18n } = useTranslation();
  const { user, refresh } = useAuth();
  const toast = useToast();
  const { data, loading, error, reload } = useApi(() => api.get('/kyc'), []);
  const countries = useMemo(() => countryOptions(i18n.language), [i18n.language]);
  const [f, setF] = useState({ country: user?.country || '', documentType: 'passport', fullName: user?.name || '', dateOfBirth: '', address: '', documentNumber: '' });
  const [front, setFront] = useState([]);
  const [back, setBack] = useState([]);
  const [selfie, setSelfie] = useState([]);
  const [support, setSupport] = useState([]);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});
  const kyc = data?.kyc;

  // The account can finish loading after this page opens: fill country and name once it arrives, if still empty.
  useEffect(() => {
    if (!user) return;
    setF((cur) => ({ ...cur, country: cur.country || user.country || '', fullName: cur.fullName || user.name || '' }));
  }, [user]);

  const set = (key, value) => { setF((cur) => ({ ...cur, [key]: value })); setErrors((e) => ({ ...e, [key]: undefined })); };
  const req = t('kyc.requiredField');
  const status = kyc?.status || 'not_started';
  const canSubmit = ['not_started', 'resubmission_required', 'rejected'].includes(status);

  const submit = async () => {
    // Show exactly which required field is missing, under that field.
    const missing = {
      country: !f.country && req,
      fullName: !f.fullName.trim() && req,
      dateOfBirth: !f.dateOfBirth && req,
      front: !front.length && req,
      selfie: !selfie.length && req,
    };
    if (Object.values(missing).some(Boolean)) {
      setErrors(missing);
      toast.error(t('kyc.incomplete'));
      setTimeout(() => document.querySelector('[aria-invalid="true"], .border-loss\\/60')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      await api.post('/kyc', toFormData({ ...f, documentFront: front[0], documentBack: back[0], selfie: selfie[0], supporting: support }));
      toast.success(t('kyc.submittedForReview')); reload(); refresh();
    } catch (e) { toast.error(e); } finally { setBusy(false); }
  };

  return (
    <div>
      <PageHeader icon={BadgeCheck} title={t('nav.verification')} subtitle={t('kyc.subtitle')} />
      <AsyncBlock loading={loading} error={error} onRetry={reload}>
        <div className="mx-auto max-w-3xl space-y-5">
          <section className="card card-pad flex items-center gap-4">
            {status === 'verified' ? <ShieldCheck className="h-10 w-10 text-profit" /> : status.includes('review') ? <Clock className="h-10 w-10 text-sky-300" /> : <FileWarning className="h-10 w-10 text-gold-400" />}
            <div className="flex-1">
              <div className="flex items-center gap-2"><p className="text-xl font-bold">{t('kyc.statusTitle')}</p><StatusBadge status={status} /></div>
              {kyc?.submittedAt && <p className="text-sm text-sand-400">{t('kyc.submittedOn', { date: formatDateTime(kyc.submittedAt, i18n.language) })}</p>}
              {kyc?.reason && ['rejected', 'resubmission_required'].includes(status) && <p className="mt-2 rounded-xl bg-loss/10 p-3 text-sm text-loss">{kyc.reason}</p>}
              {status === 'verified' && <p className="text-sm text-sand-400">{t('kyc.verifiedNote')}</p>}
            </div>
          </section>

          {canSubmit && (
            <section className="card card-pad space-y-4">
              <h3 className="text-xl font-bold">{status === 'not_started' ? t('kyc.submitDocs') : t('kyc.resubmitDocs')}</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <Select label={t('kyc.country') + ' *'} value={f.country} onChange={(e) => set('country', e.target.value)} placeholder={t('common.select')} options={countries} error={errors.country} searchable />
                <Select label={t('kyc.documentType')} value={f.documentType} onChange={(e) => set('documentType', e.target.value)} options={DOCS.map(([value, label]) => ({ value, label: t(label) }))} />
                <Input label={t('kyc.fullLegalName') + ' *'} value={f.fullName} onChange={(e) => set('fullName', e.target.value)} error={errors.fullName} />
                <Input label={t('kyc.dateOfBirth') + ' *'} type="date" max={new Date().toISOString().slice(0, 10)} value={f.dateOfBirth} onChange={(e) => set('dateOfBirth', e.target.value)} error={errors.dateOfBirth} hint={t('kyc.dobHint')} />
                <Input label={t('kyc.documentNumber')} value={f.documentNumber} onChange={(e) => set('documentNumber', e.target.value)} />
                <Input label={t('kyc.address')} value={f.address} onChange={(e) => set('address', e.target.value)} />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <FileDrop files={front} onChange={(v) => { setFront(v); setErrors((e) => ({ ...e, front: undefined })); }} multiple={false} accept={IMG + ',application/pdf'} label={t('kyc.front')} error={errors.front} />
                <FileDrop files={back} onChange={setBack} multiple={false} accept={IMG + ',application/pdf'} label={t('kyc.back')} />
                <FileDrop files={selfie} onChange={(v) => { setSelfie(v); setErrors((e) => ({ ...e, selfie: undefined })); }} multiple={false} accept={IMG} label={t('kyc.selfie')} hint={t('kyc.selfieHint')} error={errors.selfie} />
                <FileDrop files={support} onChange={setSupport} label={t('kyc.supporting')} />
              </div>
              <p className="text-xs text-sand-500">{t('kyc.secureNote')}</p>
                <button className="btn-gold min-w-[14rem] disabled:cursor-wait disabled:opacity-90" disabled={busy} onClick={submit} aria-busy={busy}>
                {busy ? <><Spinner className="h-4 w-4 text-current" />{t('kyc.submitting')}</> : t('kyc.submit')}
              </button>
            </section>
          )}
        </div>
      </AsyncBlock>
    </div>
  );
}