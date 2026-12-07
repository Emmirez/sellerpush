import { useEffect, useRef, useState } from 'react';
import { Check, Globe } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { LANGUAGES } from '../../i18n/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { cn } from '../../utils/format.js';

/** Changes the language; for members the choice is saved to their account. */
export default function LanguageSwitcher({ compact = false }) {
  const { i18n } = useTranslation();
  const { setLanguage } = useAuth();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const current = LANGUAGES.find((l) => l.code === i18n.language) || LANGUAGES[0];

  useEffect(() => {
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const choose = async (code) => {
    setOpen(false);
    try { await setLanguage(code); } catch (err) { toast.error(err); }
  };

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 rounded-full border border-white/10 px-3 py-2 text-sm font-semibold hover:border-gold-400/50" aria-haspopup="listbox" aria-expanded={open}>
        <Globe className="h-4 w-4 text-gold-400" />
        <span className={compact ? 'hidden sm:inline' : ''}>{current.native}</span>
      </button>
      {open && (
        <ul role="listbox" className="absolute end-0 z-50 mt-2 max-h-[min(70vh,26rem)] w-52 overflow-y-auto overscroll-contain rounded-2xl border border-gold-500/20 bg-ink-800 py-1 shadow-card">
          {LANGUAGES.map((l) => (
            <li key={l.code}>
              <button role="option" aria-selected={l.code === current.code} onClick={() => choose(l.code)}
                className={cn('flex w-full items-center justify-between px-4 py-2.5 text-start text-sm hover:bg-white/5', l.code === current.code && 'text-gold-300')}>
                <span>{l.native} <span className="text-xs text-sand-500">· {l.label}</span></span>
                {l.code === current.code && <Check className="h-4 w-4" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
