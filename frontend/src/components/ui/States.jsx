import { AlertTriangle, Inbox, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '../../utils/format.js';

export function Spinner({ className = 'h-5 w-5' }) {
    return <Loader2 className={cn('sp-busy animate-spin text-gold-400', className)} />;
}

export function PageLoader() {
  return (
    <div className="grid min-h-[50vh] place-items-center">
      <div className="flex flex-col items-center gap-4">
        <img src="/logo.png" alt="" className="h-14 w-auto animate-pulse" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
        <Spinner className="h-6 w-6" />
      </div>
    </div>
  );
}

export function Skeleton({ className = 'h-5 w-full' }) {
  return <div className={cn('skeleton', className)} />;
}

export function EmptyState({ icon: Icon = Inbox, title, text, action }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
      <div className="grid h-14 w-14 place-items-center rounded-2xl border border-gold-500/20 bg-ink-700 text-gold-400"><Icon className="h-6 w-6" /></div>
      <p className="font-display text-xl font-bold">{title || t('common.noData')}</p>
      {text && <p className="max-w-sm text-sm text-sand-400">{text}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-10 text-center">
      <div className="grid h-14 w-14 place-items-center rounded-2xl border border-loss/30 bg-loss/10 text-loss"><AlertTriangle className="h-6 w-6" /></div>
      <p className="font-display text-xl font-bold">{t('common.error')}</p>
      <p className="max-w-sm text-sm text-sand-400">{error?.message}</p>
      {onRetry && <button className="btn-outline btn-sm" onClick={onRetry}>{t('common.retry')}</button>}
    </div>
  );
}

/** Renders loading / error / empty / content in one place. */
export function AsyncBlock({ loading, error, empty, onRetry, emptyProps, children, skeleton }) {
  if (loading) return skeleton || <div className="space-y-3 p-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-14 w-full" />)}</div>;
  if (error) return <ErrorState error={error} onRetry={onRetry} />;
  if (empty) return <EmptyState {...emptyProps} />;
  return children;
}
