import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Award, Ban, Flag, ImageOff, Lock } from 'lucide-react';
import { api, toFormData } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { useSeo } from '../../../hooks/useSeo.js';
import { useAuth } from '../../../context/AuthContext.jsx';
import { useToast } from '../../../context/ToastContext.jsx';
import { Avatar, FileDrop } from '../../../components/ui/Misc.jsx';
import { AsyncBlock, EmptyState, Spinner } from '../../../components/ui/States.jsx';
import { Select, Textarea, Input } from '../../../components/ui/Field.jsx';
import Modal from '../../../components/ui/Modal.jsx';
import ConfirmDialog from '../../../components/ui/ConfirmDialog.jsx';
import ShareButtons from '../../../components/shared/ShareButtons.jsx';
import Logo from '../../../components/ui/Logo.jsx';
import { countryName, flagEmoji } from '../../../data/countries.js';
import BackLink from '../../../components/ui/BackLink.jsx';

const CATS = [['fraud', 'reports.catFraud'], ['harassment', 'reports.catHarassment'], ['impersonation', 'reports.catImpersonation'], ['suspicious_activity', 'reports.catSuspicious'], ['misconduct', 'reports.catMisconduct']];

function ReportModal({ open, onClose, username }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [cat, setCat] = useState('fraud');
  const [incidentDate, setIncidentDate] = useState('');
  const [desc, setDesc] = useState('');
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (desc.trim().length < 20) { toast.error(t('pp.describe')); return; }
    setBusy(true);
    try {
      const { report } = await api.post('/reports', toFormData({ username, category: cat, description: desc, incidentDate: incidentDate || undefined, evidence: files }));
      toast.success(t('pp.received', { reference: report.reference })); onClose(); setDesc(''); setFiles([]);
    } catch (e) { toast.error(e); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title={t('pp.reportTitle', { username })} subtitle={t('pp.confidential')}
      footer={<><button className="btn-ghost" onClick={onClose}>{t('common.cancel')}</button><button className="btn-gold" onClick={submit} disabled={busy}>{busy && <Spinner className="h-4 w-4 text-current" />}{t('pp.submitReport')}</button></>}>
      <div className="space-y-3">
        <Select label={t('pp.category')} value={cat} onChange={(e) => setCat(e.target.value)} options={CATS.map(([value, label]) => ({ value, label: t(label) }))} />
        <Input label={t('pp.incidentDate')} type="date" value={incidentDate} onChange={(e) => setIncidentDate(e.target.value)} hint={t('pp.incidentHint')} />
        <Textarea label={t('pp.description')} value={desc} maxLength={4000} onChange={(e) => setDesc(e.target.value)} />
        <FileDrop files={files} onChange={setFiles} label={t('pp.evidence')} />
      </div>
    </Modal>
  );
}

/** Direct-link only, sign-in required, never indexed (spec §8). */
export default function PublicProfilePage() {
  const { username } = useParams();
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const toast = useToast();
  useSeo({ title: `@${username} · SellerPush` }, { noindex: true });
  const { data, loading, error, reload } = useApi(() => api.get(`/profiles/${username}`), [username]);
  const [report, setReport] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);
  const p = data?.profile;
  const self = user?.username?.toLowerCase() === username.toLowerCase();

  const act = async () => {
    setBusy(true);
    try {
      if (confirm === 'block') { await api.post('/account/blocks', { username }); toast.success(t('pp.blockedToast')); }
      if (confirm === 'avatar') { await api.post(`/profiles/${username}/report-avatar`); toast.success(t('pp.avatarReported')); }
      setConfirm(null); if (confirm === 'block') reload();
    } catch (e) { toast.error(e); } finally { setBusy(false); }
  };

  return (
    <div className="min-h-screen bg-ink-900">
      <header className="flex h-16 items-center justify-between border-b border-gold-500/10 px-4 sm:px-6"><Logo to="/dashboard" /><BackLink to="/dashboard">{t('pp.dashboard')}</BackLink></header>
      <main className="mx-auto max-w-2xl px-4 py-10">
        <AsyncBlock loading={loading} error={error && error.status !== 404 && error.status !== 403 ? error : null} onRetry={reload}>
          {!p ? <EmptyState icon={Lock} title={t('pp.unavailable')} text={t('pp.unavailableText')} /> : (
            <div className="card card-pad text-center">
              <Avatar src={p.avatarUrl} name={p.username} size={112} className="mx-auto" />
              <h1 className="mt-4 text-4xl font-extrabold">@{p.username}</h1>
              {p.country && <p className="text-sand-400">{flagEmoji(p.country)} {countryName(p.country, i18n.language)}</p>}
              {p.referralTier && <p className="mt-3 inline-flex items-center gap-2 rounded-full border border-gold-500/30 bg-gold-500/10 px-4 py-1.5 text-sm font-bold text-gold-300"><Award className="h-4 w-4" />{t('pp.tierReferrer', { tier: p.referralTier })}</p>}
              <div className="mt-4 flex flex-wrap justify-center gap-2">{(p.badges || []).map((b) => <span key={b} className="chip border border-gold-500/30 text-gold-300">{b}</span>)}</div>
              <div className="mt-6 flex justify-center"><ShareButtons url={window.location.href} text={t('profile.shareText', { username: `@${p.username}` })} /></div>
              {!self && (
                <div className="mt-6 flex flex-wrap justify-center gap-2 border-t border-white/5 pt-5">
                  <button className="btn-ghost btn-sm" onClick={() => setReport(true)}><Flag className="h-4 w-4" />{t('pp.reportMember')}</button>
                  {p.avatarUrl && <button className="btn-ghost btn-sm" onClick={() => setConfirm('avatar')}><ImageOff className="h-4 w-4" />{t('pp.reportPicture')}</button>}
                  <button className="btn-ghost btn-sm text-loss" onClick={() => setConfirm('block')}><Ban className="h-4 w-4" />{t('pp.block')}</button>
                </div>
              )}
            </div>
          )}
        </AsyncBlock>
      </main>
      <ReportModal open={report} onClose={() => setReport(false)} username={username} />
      <ConfirmDialog open={!!confirm} onClose={() => setConfirm(null)} onConfirm={act} busy={busy} danger={confirm === 'block'}
        title={confirm === 'block' ? t('pp.blockTitle', { username }) : t('pp.reportPictureTitle')}
        message={confirm === 'block' ? t('pp.blockMessage') : t('pp.reportPictureMessage')} />
    </div>
  );
}
