import { forwardRef, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '../../utils/format.js';

/**
 * Custom dropdown used everywhere instead of the browser's native <select>.
 * Same API as a native select: `value`, `onChange(e)` with `e.target.value`, `name`, `disabled`, `options`.
 * - Keyboard: ↑ ↓ Home End to move, Enter/Space to choose, Esc to close, type letters to jump.
 * - Long lists (more than 8 options) get a search box.
 * - The menu renders in a portal, so it is never clipped by tables, cards or modals, and flips up near the bottom of the screen.
 */
const SelectControl = forwardRef(function SelectControl({
  value, defaultValue, onChange, options = [], placeholder, name, id, disabled, size = 'md',
  className = '', invalid, searchable, 'aria-label': ariaLabel, ...rest
}, ref) {
  const { t } = useTranslation();
  const autoId = useId();
  const listId = `${id || autoId}-list`;
  const controlled = value !== undefined;
  const [inner, setInner] = useState(defaultValue ?? '');
  const current = controlled ? value : inner;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(-1);
  const [pos, setPos] = useState(null);
  const btnRef = useRef(null);
  const listRef = useRef(null);
  const searchRef = useRef(null);
  const typed = useRef({ text: '', at: 0 });

  const items = useMemo(() => {
    const base = options.map((o) => (typeof o === 'object' ? o : { value: o, label: String(o) }));
    return placeholder !== undefined && placeholder !== null ? [{ value: '', label: placeholder, placeholder: true }, ...base] : base;
  }, [options, placeholder]);
  const showSearch = searchable ?? items.length > 8;
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? items.filter((o) => String(o.label).toLowerCase().includes(q) || String(o.value).toLowerCase().includes(q)) : items;
  }, [items, query]);
  const selected = items.find((o) => String(o.value) === String(current ?? ''));

  const setRefs = (el) => { btnRef.current = el; if (typeof ref === 'function') ref(el); else if (ref) ref.current = el; };

  const place = useCallback(() => {
    const r = btnRef.current?.getBoundingClientRect();
    if (!r) return;
    const maxH = 300;
    const below = window.innerHeight - r.bottom;
    const up = below < Math.min(maxH, 220) && r.top > below;
    // At least as wide as the button (and 240px), never wider than the screen; long option names wrap.
    const vw = window.innerWidth;
    const width = Math.min(Math.max(r.width, 240), vw - 16);
    const rtl = document.documentElement.dir === 'rtl';
    let left = rtl ? r.right - width : r.left;
    left = Math.max(8, Math.min(left, vw - width - 8));
    setPos({ left, width, top: up ? undefined : r.bottom + 6, bottom: up ? window.innerHeight - r.top + 6 : undefined, maxH: Math.min(maxH, (up ? r.top : below) - 16) });
  }, []);

  const openMenu = () => {
    if (disabled) return;
    place();
    setQuery('');
    const idx = items.findIndex((o) => String(o.value) === String(current ?? ''));
    setActive(idx >= 0 ? idx : 0);
    setOpen(true);
  };
  const close = (focus = true) => { setOpen(false); if (focus) btnRef.current?.focus(); };

  const choose = (o) => {
    if (!o || o.disabled) return;
    if (!controlled) setInner(o.value);
    onChange?.({ target: { value: o.value, name }, currentTarget: { value: o.value, name } });
    close();
  };

  useLayoutEffect(() => { if (open) place(); }, [open, place]);
  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => { if (!btnRef.current?.contains(e.target) && !listRef.current?.contains(e.target)) close(false); };
    const onMove = () => place();
    document.addEventListener('mousedown', onDoc);
    window.addEventListener('resize', onMove);
    window.addEventListener('scroll', onMove, true);
    if (showSearch) setTimeout(() => searchRef.current?.focus(), 0);
    return () => { document.removeEventListener('mousedown', onDoc); window.removeEventListener('resize', onMove); window.removeEventListener('scroll', onMove, true); };
  }, [open, place, showSearch]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open || active < 0) return;
    listRef.current?.querySelector(`[data-idx="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active, open]);

  const move = (dir) => {
    if (!visible.length) return;
    let i = active;
    for (let n = 0; n < visible.length; n += 1) {
      i = dir === 'first' ? n : dir === 'last' ? visible.length - 1 - n : (i + dir + visible.length) % visible.length;
      if (!visible[i].disabled) break;
    }
    setActive(i);
  };

  const onKeyDown = (e) => {
    if (disabled) return;
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); openMenu(); }
      return;
    }
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'Tab') close(false);
    else if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
    else if (e.key === 'Home') { e.preventDefault(); move('first'); }
    else if (e.key === 'End') { e.preventDefault(); move('last'); }
    else if (e.key === 'Enter' || (e.key === ' ' && !showSearch)) { e.preventDefault(); choose(visible[active]); }
    else if (!showSearch && e.key.length === 1) {
      const now = Date.now();
      typed.current = { text: (now - typed.current.at < 700 ? typed.current.text : '') + e.key.toLowerCase(), at: now };
      const i = visible.findIndex((o) => String(o.label).toLowerCase().startsWith(typed.current.text));
      if (i >= 0) setActive(i);
    }
  };

  const sm = size === 'sm';
  return (
    <>
      <button
        ref={setRefs} type="button" id={id} name={name} disabled={disabled}
        role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls={listId} aria-label={ariaLabel} aria-invalid={invalid || undefined}
        onClick={() => (open ? close() : openMenu())} onKeyDown={onKeyDown}
        className={cn(
          'flex w-full items-center justify-between gap-2 rounded-xl border bg-ink-900 text-start transition',
          'focus:border-gold-400 focus:outline-none focus:ring-2 focus:ring-gold-500/20',
          sm ? 'px-3 py-1.5 text-sm' : 'px-4 py-3',
          open ? 'border-gold-400 ring-2 ring-gold-500/20' : 'border-gold-500/20 hover:border-gold-500/40',
          invalid && 'border-loss/60', disabled && 'cursor-not-allowed opacity-50', className,
        )}
        {...rest}
      >
        <span className={cn('truncate', (!selected || selected.placeholder) && 'text-sand-500')}>{selected ? selected.label : (placeholder ?? t('common.select', 'Select'))}</span>
        <ChevronDown className={cn('h-4 w-4 shrink-0 text-gold-400 transition-transform', open && 'rotate-180')} />
      </button>
      {open && pos && createPortal(
        <div
          ref={listRef}
          className="fixed z-[200] overflow-hidden rounded-xl border border-gold-500/25 bg-ink-800 shadow-card"
          style={{ left: pos.left, top: pos.top, bottom: pos.bottom, width: pos.width }}
          dir={document.documentElement.dir}
        >
          {showSearch && (
            <div className="relative border-b border-white/5 p-2">
              <Search className="pointer-events-none absolute start-4 top-1/2 h-4 w-4 -translate-y-1/2 text-sand-500" />
              <input
                ref={searchRef} value={query} onKeyDown={onKeyDown}
                onChange={(e) => { setQuery(e.target.value); setActive(0); }}
                placeholder={t('common.search')} aria-label={t('common.search')}
                className="w-full rounded-lg bg-ink-900 py-2 pe-3 ps-9 text-sm text-sand-100 placeholder:text-sand-600 focus:outline-none focus:ring-1 focus:ring-gold-500/40"
              />
            </div>
          )}
          <ul id={listId} role="listbox" className="overflow-y-auto py-1" style={{ maxHeight: Math.max(120, pos.maxH - (showSearch ? 56 : 0)) }}>
            {visible.length === 0 && <li className="px-4 py-3 text-sm text-sand-500">{t('common.noResults', 'No matches')}</li>}
            {visible.map((o, i) => {
              const isSel = String(o.value) === String(current ?? '');
              return (
                <li
                  key={`${o.value}-${i}`} data-idx={i} role="option" aria-selected={isSel} aria-disabled={o.disabled || undefined}
                  onMouseEnter={() => setActive(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => choose(o)}
                  className={cn(
                    'mx-1 flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 text-sm',
                    sm ? 'py-1.5' : 'py-2.5',
                    i === active && 'bg-white/5', isSel ? 'font-semibold text-gold-300' : 'text-sand-200',
                    o.placeholder && !isSel && 'text-sand-500', o.disabled && 'cursor-not-allowed opacity-40',
                  )}
                >
                  <span className="min-w-0 break-words">{o.label}</span>
                  {isSel && <Check className="h-4 w-4 shrink-0 text-gold-400" />}
                </li>
              );
            })}
          </ul>
        </div>,
        document.body,
      )}
    </>
  );
});

export default SelectControl;
