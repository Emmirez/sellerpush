import { cn } from '../../utils/format.js';

/** Small gold count pill for menu items (99+ cap). `dot` shows just a dot (collapsed menus, "More" buttons). */
export default function CountBadge({ count, dot = false, className }) {
  if (!count) return null;
  if (dot) return <span className={cn('absolute h-2.5 w-2.5 rounded-full bg-gold-400 ring-2 ring-ink-900', className)} aria-hidden="true" />;
  return (
    <span className={cn('ms-auto inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-gold-300 to-gold-500 px-1.5 text-[11px] font-extrabold leading-none text-ink-900 shadow-gold', className)}>
      {count > 99 ? '99+' : count}
    </span>
  );
}