import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AtSign, BadgeCheck, CheckCircle2, Globe2, Lock, User, XCircle } from 'lucide-react';
import { api } from '../../../api/client.js';
import { useAuth } from '../../../context/AuthContext.jsx';
import { useToast } from '../../../context/ToastContext.jsx';
import { useDebounce } from '../../../hooks/useDebounce.js';
import { KV, PageHeader } from '../../../components/ui/Misc.jsx';
import { Input, Switch } from '../../../components/ui/Field.jsx';
import { Spinner } from '../../../components/ui/States.jsx';
import StatusBadge from '../../../components/ui/StatusBadge.jsx';
import AvatarEditor from '../../../components/account/AvatarEditor.jsx';
import ShareButtons from '../../../components/shared/ShareButtons.jsx';
import { countryName, flagEmoji } from '../../../data/countries.js';
import { USERNAME_RE } from '../../../utils/validation.js';
import { formatDate } from '../../../utils/format.js';

const SITE = import.meta.env.VITE_SITE_URL || window.location.origin;

export default function ProfilePage() {
  const { t, i18n } = useTranslation();
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [username, setUsername] = useState(user?.username || '');
  const [avail, setAvail] = useState(null);
  const [busy, setBusy] = useState(false);
  const du = useDebounce(username, 400);
  const nextChange = user?.usernameChangedAt ? new Date(new Date(user.usernameChangedAt).getTime() + 90 * 86400000) : null;
  const canChange = !nextChange || nextChange <= new Date();

  useEffect(() => {
    if (!USERNAME_RE.test(du) || du.toLowerCase() === user?.username?.toLowerCase()) { setAvail(null); return; }
    api.get('/auth/username-available', { username: du }).then((r) => setAvail(r.available)).catch(() => setAvail(null));
  }, [du, user?.username]);

  const saveUsername = async () => {
    setBusy(true);
    try { const r = await api.patch('/account/username', { username }); setUser(r.user); toast.success(t('profile.usernameUpdated')); } catch (e) { toast.error(e); } finally { setBusy(false); }
  };
  const setPublic = async (v) => {
    try { const r = await api.patch('/account/profile-visibility', { public: v }); setUser(r.user); } catch (e) { toast.error(e); }
  };

  const link = `${SITE}/u/${user?.username}`;
  return (
    <div>
      <PageHeader icon={User} title={t('nav.profile')} />
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card card-pad space-y-6">
          <AvatarEditor />
          <div>
            <KV label={t('auth.fullName')}>{user?.name}</KV>
            <KV label={t('profile.sellerPushId')}><span className="font-mono">{user?.sellerPushId}</span></KV>
            <KV label={t('auth.email')}>{user?.email}</KV>
            <KV label={t('profile.country')}>{flagEmoji(user?.country)} {countryName(user?.country, i18n.language)}</KV>
            <KV label={t('profile.memberSince')}>{formatDate(user?.createdAt, i18n.language)}</KV>
            <KV label={t('nav.verification')}><StatusBadge status={user?.kycStatus || 'not_started'} /></KV>
          </div>
        </section>
        <div className="space-y-6">
          <section className="card card-pad">
            <h3 className="flex items-center gap-2 text-xl font-bold"><AtSign className="h-5 w-5 text-gold-400" />{t('auth.username')}</h3>
            <p className="mt-1 text-sm text-sand-400">{t('profile.usernameNote')}</p>
            <div className="mt-4 flex gap-2">
              <Input className="flex-1" value={username} disabled={!canChange} onChange={(e) => setUsername(e.target.value.replace(/[^a-zA-Z0-9]/g, '').slice(0, 16))} />
              <button className="btn-gold" disabled={!canChange || busy || !USERNAME_RE.test(username) || avail === false || username.toLowerCase() === user?.username?.toLowerCase()} onClick={saveUsername}>{busy && <Spinner className="h-4 w-4 text-current" />}{t('common.save')}</button>
            </div>
            {avail != null && <p className={`mt-1 flex items-center gap-1 text-xs ${avail ? 'text-profit' : 'text-loss'}`}>{avail ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}{avail ? t('auth.usernameAvailable') : t('auth.usernameTaken')}</p>}
            {!canChange && <p className="mt-2 flex items-center gap-1 text-xs text-sand-500"><Lock className="h-3.5 w-3.5" />{t('profile.nextChange', { date: formatDate(nextChange, i18n.language) })}</p>}
          </section>
          <section className="card card-pad">
            <h3 className="flex items-center gap-2 text-xl font-bold"><Globe2 className="h-5 w-5 text-gold-400" />{t('settings.publicProfile')}</h3>
            <Switch label={t('settings.publicProfile')} description={t('settings.publicProfileHint')} checked={!!user?.publicProfile} onChange={setPublic} />
            <p className="mt-2 text-xs text-sand-500">{t('profile.publicNote')}</p>
            {user?.publicProfile && <div className="mt-4"><ShareButtons url={link} text={t('profile.shareText', { username: user.username })} /></div>}
          </section>
          <section className="card card-pad">
            <h3 className="flex items-center gap-2 text-xl font-bold"><BadgeCheck className="h-5 w-5 text-gold-400" />{t('profile.badges')}</h3>
            <div className="mt-3 flex flex-wrap gap-2">{(user?.badges || []).length ? user.badges.map((b) => <span key={b} className="chip border border-gold-500/30 bg-gold-500/10 text-gold-300">{b}</span>) : <p className="text-sm text-sand-500">{t('profile.badgesEmpty')}</p>}</div>
          </section>
        </div>
      </div>
    </div>
  );
}
