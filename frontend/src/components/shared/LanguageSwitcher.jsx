import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Globe, Search } from 'lucide-react';
import { SITE_LANGUAGES, findLanguage, flagUrl, getSiteLanguage, setSiteLanguage, shortCode } from '../../i18n/googleTranslate.js';
import { cn } from '../../utils/format.js';

/** Header language picker. Translation is done by Google in the browser; the choice is remembered on this device. */
export default function LanguageSwitcher({ compact = false }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const ref = useRef(null);
  const searchRef = useRef(null);
  const lang = getSiteLanguage();
  const current = findLanguage(lang);

  useEffect(() => {
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  useEffect(() => {
    if (open) { setQ(''); setTimeout(() => searchRef.current?.focus(), 30); }
  }, [open]);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? SITE_LANGUAGES.filter((l) => l.label.toLowerCase().includes(s) || l.code.toLowerCase().startsWith(s)) : SITE_LANGUAGES;
  }, [q]);

  const choose = (code) => { setOpen(false); setSiteLanguage(code); };

  return (
    <div className="notranslate relative" ref={ref} translate="no">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-haspopup="listbox" aria-expanded={open} aria-label={`Language: ${current.label}`}
        className="flex items-center gap-2 rounded-full border border-white/10 py-1.5 pe-3 ps-1.5 text-sm font-semibold hover:border-gold-400/50">
        <img src={flagUrl(current.flag)} alt="" className="h-6 w-6 rounded-full object-cover ring-1 ring-white/15" />
        <span className={compact ? 'hidden sm:inline' : ''}>{compact ? shortCode(current.code) : current.label}</span>
        <ChevronDown className={cn('h-3.5 w-3.5 text-sand-400 transition', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="absolute end-0 z-50 mt-2 w-[min(18rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-gold-500/20 bg-ink-800 shadow-card" role="dialog" aria-label="Choose language">
          <div className="border-b border-white/5 p-2">
            <div className="relative">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-sand-500" aria-hidden />
              <input ref={searchRef} type="search" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
                placeholder="Search language…" aria-label="Search language"
                className="h-10 w-full rounded-xl border border-white/10 bg-ink-900 pe-3 ps-9 text-sm text-sand-100 placeholder:text-sand-500 focus:border-gold-400/60 focus:outline-none [&::-webkit-search-cancel-button]:hidden" />
            </div>
          </div>
          <ul role="listbox" aria-label="Languages" className="max-h-[min(60vh,20rem)] overflow-y-auto overscroll-contain p-1.5">
            {list.map((l) => {
              const on = l.code === current.code;
              return (
                <li key={l.code}>
                  <button type="button" role="option" aria-selected={on} onClick={() => choose(l.code)}
                    className={cn('flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-start text-sm transition-colors', on ? 'bg-gold-500/10 font-semibold text-gold-300' : 'text-sand-200 hover:bg-white/5')}>
                    <img src={flagUrl(l.flag)} alt="" loading="lazy" className="h-5 w-5 shrink-0 rounded-full object-cover ring-1 ring-white/15" />
                    <span className="min-w-0 flex-1 truncate">{l.label}</span>
                    <span className="text-[11px] font-semibold text-sand-500">{shortCode(l.code)}</span>
                    {on && <Check className="h-4 w-4 shrink-0" aria-hidden />}
                  </button>
                </li>
              );
            })}
            {!list.length && <li className="px-3 py-4 text-center text-sm text-sand-500">No language found</li>}
          </ul>
          <p className="flex items-center gap-1.5 border-t border-white/5 px-3 py-2 text-[11px] text-sand-500"><Globe className="h-3 w-3" aria-hidden />Translated automatically by Google</p>
        </div>
      )}
    </div>
  );
}