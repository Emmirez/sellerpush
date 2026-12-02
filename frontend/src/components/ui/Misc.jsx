import { useState } from 'react';
import { motion } from 'framer-motion';
import { Check, ChevronLeft, ChevronRight, Copy, Upload, FileText, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn, copyText, initials } from '../../utils/format.js';

export function PageHeader({ title, subtitle, eyebrow, actions, icon: Icon }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex items-start gap-3">
        {Icon && <div className="mt-1 grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-gold-500/20 bg-ink-750 text-gold-400"><Icon className="h-5 w-5" /></div>}
        <div>
          {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
          <h1 className="text-3xl font-extrabold sm:text-4xl">{title}</h1>
          {subtitle && <p className="mt-1 max-w-2xl text-sm text-sand-400">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </motion.div>
  );
}

export function CopyButton({ text, className = '', label }) {
  const { t } = useTranslation();
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className={cn('inline-flex items-center gap-1.5 rounded-lg p-1.5 text-sand-400 transition hover:bg-white/5 hover:text-gold-300', className)}
      onClick={async (e) => { e.stopPropagation(); if (await copyText(text)) { setDone(true); setTimeout(() => setDone(false), 1400); } }}
      aria-label={t('common.copy')}
      title={t('common.copy')}
    >
      {done ? <Check className="h-4 w-4 text-profit" /> : <Copy className="h-4 w-4" />}
      {label && <span className="text-xs font-semibold">{done ? t('common.copied') : label}</span>}
    </button>
  );
}

export function Avatar({ src, name, size = 40, className = '' }) {
  const [failed, setFailed] = useState(false);
  return src && !failed ? (
    <img src={src} alt={name || ''} onError={() => setFailed(true)} style={{ width: size, height: size }} className={cn('shrink-0 rounded-full border border-gold-500/30 object-cover', className)} />
  ) : (
    <span style={{ width: size, height: size, fontSize: size * 0.38 }} className={cn('grid shrink-0 place-items-center rounded-full border border-gold-500/30 bg-gradient-to-br from-ink-600 to-ink-750 font-display font-bold text-gold-300', className)}>
      {initials(name)}
    </span>
  );
}

export function Tabs({ tabs, value, onChange, className = '' }) {
  return (
        <div className={cn('flex max-w-full gap-1 overflow-x-auto rounded-2xl border border-white/5 bg-ink-850 p-1', className)} role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab.value}
          role="tab"
          aria-selected={value === tab.value}
          onClick={() => onChange(tab.value)}
          className={cn('relative whitespace-nowrap rounded-xl px-4 py-2 text-sm font-bold transition', value === tab.value ? 'text-ink-900' : 'text-sand-400 hover:text-sand-100')}
        >
          {value === tab.value && <motion.span layoutId={`tab-${tabs.map((x) => x.value).join('')}`} className="absolute inset-0 rounded-xl bg-gradient-to-b from-gold-300 to-gold-500" />}
          <span className="relative flex items-center gap-1.5">{tab.icon && <tab.icon className="h-4 w-4" />}{tab.label}{tab.count != null && <span className="opacity-70">({tab.count})</span>}</span>
        </button>
      ))}
    </div>
  );
}

export function Pagination({ page, pages, onChange }) {
  const { t } = useTranslation();
  if (!pages || pages <= 1) return null;
  return (
    <div className="flex items-center justify-between gap-3 px-1 pt-4 text-sm text-sand-400">
      <span>{t('common.page', { page, pages })}</span>
      <div className="flex gap-2">
        <button className="btn-outline btn-sm" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label={t('ui.previousPage')}><ChevronLeft className="h-4 w-4 rtl:rotate-180" /></button>
        <button className="btn-outline btn-sm" disabled={page >= pages} onClick={() => onChange(page + 1)} aria-label={t('ui.nextPage')}><ChevronRight className="h-4 w-4 rtl:rotate-180" /></button>
      </div>
    </div>
  );
}

/** Image/PDF picker with client-side type and size checks (server re-validates). */
export function FileDrop({ files, onChange, accept = 'image/jpeg,image/png,image/webp,application/pdf', multiple = true, maxMb = 10, label, hint, error }) {
  const { t } = useTranslation();
  const [err, setErr] = useState('');
  const allowed = accept.split(',');
  const add = (list) => {
    const arr = Array.from(list || []);
    const bad = arr.find((f) => !allowed.includes(f.type) || f.size > maxMb * 1024 * 1024);
    if (bad) { setErr(t('ui.fileError', { name: bad.name, types: allowed.map((a) => a.split('/')[1].toUpperCase()).join(', '), mb: maxMb })); return; }
    setErr('');
    onChange(multiple ? [...(files || []), ...arr].slice(0, 5) : arr.slice(0, 1));
  };
  return (
    <div>
        <label className={`flex cursor-pointer flex-col items-center gap-2 rounded-2xl border border-dashed bg-ink-900/60 px-4 py-6 text-center transition hover:border-gold-400 ${error && !err ? 'border-loss/60' : 'border-gold-500/30'}`}
        onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); add(e.dataTransfer.files); }}>
        <Upload className="h-5 w-5 text-gold-400" />
        <span className="text-sm font-semibold">{label || t('ui.attachFiles')}</span>
        <span className="text-xs text-sand-500">{hint || t('ui.fileHint', { mb: maxMb })}</span>
        <input type="file" className="hidden" accept={accept} multiple={multiple} onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
      </label>
           {(err || error) && <p className="mt-1.5 text-xs font-medium text-loss">{err || error}</p>} 
      {files?.length > 0 && (
        <ul className="mt-2 space-y-1.5">
          {files.map((f, i) => (
            <li key={`${f.name}-${i}`} className="flex items-center gap-2 rounded-xl bg-ink-700 px-3 py-2 text-xs">
              <FileText className="h-4 w-4 text-gold-400" /><span className="flex-1 truncate">{f.name}</span>
              <button type="button" onClick={() => onChange(files.filter((_, j) => j !== i))} aria-label={t('ui.removeFile')}><X className="h-4 w-4 text-sand-500 hover:text-loss" /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function StatCard({ icon: Icon, label, value, sub, tone = 'gold', children, className = '' }) {
  const toneCls = { gold: 'text-gold-400 bg-gold-500/10 border-gold-500/20', green: 'text-profit bg-profit/10 border-profit/20', blue: 'text-sky-300 bg-sky-500/10 border-sky-500/20', red: 'text-loss bg-loss/10 border-loss/20' }[tone];
  return (
    <motion.div whileHover={{ y: -2 }} className={cn('card card-pad', className)}>
      <div className="flex items-center gap-3">
        {Icon && <span className={cn('grid h-10 w-10 place-items-center rounded-xl border', toneCls)}><Icon className="h-5 w-5" /></span>}
        <span className="text-sm font-semibold text-sand-300">{label}</span>
      </div>
      <div className="mt-4 font-display text-3xl font-bold">{value}</div>
      {sub && <div className="mt-1 text-xs text-sand-500">{sub}</div>}
      {children}
    </motion.div>
  );
}

export function KV({ label, children }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-white/5 py-2.5 text-sm last:border-0">
      <span className="text-sand-400">{label}</span>
      <span className="text-end font-semibold">{children}</span>
    </div>
  );
}
