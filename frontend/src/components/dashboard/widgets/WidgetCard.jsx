import { cn } from '../../../utils/format.js';

export default function WidgetCard({ title, subtitle, icon: Icon, action, children, className = '', bodyClass = '' }) {
  return (
    <section className={cn('card flex h-full flex-col', className)}>
      {(title || action) && (
        <header className="flex items-start justify-between gap-3 px-5 pb-2 pt-5 sm:px-6">
          <div>
            <h3 className="text-xl font-bold">{title}</h3>
            {subtitle && <p className="mt-0.5 text-sm text-sand-400">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-2">
            {action}
            {Icon && <span className="grid h-11 w-11 place-items-center rounded-2xl border border-gold-500/25 bg-gold-500/5 text-gold-400"><Icon className="h-5 w-5" /></span>}
          </div>
        </header>
      )}
      <div className={cn('flex-1 px-5 pb-5 sm:px-6', bodyClass)}>{children}</div>
    </section>
  );
}
