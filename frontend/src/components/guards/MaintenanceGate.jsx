import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Wrench } from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import i18n from '../../i18n/index.js';

function Countdown({ until }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const left = Math.max(0, new Date(until).getTime() - now);
  const h = Math.floor(left / 3600000); const m = Math.floor((left % 3600000) / 60000); const s = Math.floor((left % 60000) / 1000);
  return <div className="mt-6 font-display text-5xl font-bold text-gold-300 num">{String(h).padStart(2, '0')}:{String(m).padStart(2, '0')}:{String(s).padStart(2, '0')}</div>;
}

/** Shows the maintenance page to members; admins and allow-listed IPs pass (decided by the API). */
export default function MaintenanceGate({ children }) {
  const { isAdmin } = useAuth();
  const { pathname } = useLocation();
  const [state, setState] = useState(null);

  useEffect(() => {
    api.get('/public/status').then(setState).catch(() => setState(null));
  }, [pathname]);

  const bypass = isAdmin || pathname === '/login' || pathname.startsWith('/admin') || state?.bypass;
  if (!state?.maintenance?.enabled || bypass) return children;
  const m = state.maintenance;
  return (
    <div className="grid min-h-screen place-items-center bg-ink-900 px-6 text-center glow-grid">
      <div className="max-w-lg">
        <img src="/logo.png" alt="SellerPush" className="mx-auto h-16 w-auto" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
        <div className="mx-auto mt-8 grid h-14 w-14 place-items-center rounded-2xl bg-gold-500/10 text-gold-400"><Wrench className="h-6 w-6" /></div>
        <h1 className="mt-6 text-4xl font-extrabold">{m.title || i18n.t('maintenance.title')}</h1>
        <p className="mt-3 text-sand-300">{m.message || i18n.t('maintenance.text')}</p>
        {m.showCountdown && m.endsAt && <Countdown until={m.endsAt} />}
      </div>
    </div>
  );
}
