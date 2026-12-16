import { useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { api } from '../../api/client.js';
import { Avatar } from '../ui/Misc.jsx';
import { Spinner } from '../ui/States.jsx';
import { Input } from '../ui/Field.jsx';
import { formatMoney } from '../../utils/format.js';

const MIN_CHARS = 2;

/**
 * Search-as-you-type member picker for admin forms.
 * Starts searching after 2 characters (name, username, email or SellerPush ID) and returns the chosen member object.
 */
export default function MemberPicker({ value, onChange, label = 'Member' }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const ready = q.trim().length >= MIN_CHARS;

  useEffect(() => {
    if (!ready) { setResults([]); setBusy(false); return undefined; }
    setBusy(true);
    const id = setTimeout(() => {
      api.get(`/admin/members?q=${encodeURIComponent(q.trim())}&limit=8`)
        .then((r) => setResults(r.items || []))
        .catch(() => setResults([]))
        .finally(() => setBusy(false));
    }, 250);
    return () => clearTimeout(id);
  }, [q, ready]);

  useEffect(() => {
    const close = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  return (
    <div>
      <p className="label">{label}</p>
      {value ? (
        <div className="flex items-center gap-3 rounded-2xl border border-gold-500/30 bg-gold-500/5 p-3">
          <Avatar src={value.avatarUrl} name={value.name} size={38} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold">{value.name}</p>
            <p className="truncate text-xs text-sand-400">
              <span className="font-mono text-gold-300">{value.sellerPushId}</span> · @{value.username}
              {value.wallet && <> · {formatMoney(value.wallet.available)} available</>}
            </p>
          </div>
          <button type="button" onClick={() => onChange(null)} className="rounded-lg p-1.5 text-sand-400 hover:bg-white/10 hover:text-sand-100" aria-label="Change member"><X className="h-4 w-4" /></button>
        </div>
      ) : (
        <div className="relative" ref={box}>
          <Input icon={Search} placeholder="Type 2+ letters: name, username, email or SP- ID" value={q}
            onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} autoComplete="off" />
          {open && ready && (
            <div className="absolute inset-x-0 top-full z-30 mt-2 max-h-72 overflow-y-auto rounded-2xl border border-gold-500/20 bg-ink-850 shadow-2xl">
              {busy ? <div className="grid place-items-center py-6"><Spinner className="h-5 w-5" /></div>
                : !results.length ? <p className="px-4 py-5 text-sm text-sand-500">No members found.</p>
                  : results.map((m) => (
                    <button key={m._id} type="button" onClick={() => { onChange(m); setQ(''); setOpen(false); }}
                      className="flex w-full items-center gap-3 border-b border-white/5 px-4 py-2.5 text-start last:border-0 hover:bg-white/5">
                      <Avatar src={m.avatarUrl} name={m.name} size={32} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold">{m.name}</span>
                        <span className="block truncate text-xs text-sand-500">@{m.username} · {m.email}</span>
                      </span>
                      <span className="shrink-0 font-mono text-xs text-gold-300">{m.sellerPushId}</span>
                    </button>
                  ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}