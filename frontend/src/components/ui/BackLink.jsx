import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { cn } from '../../utils/format.js';

/** Back / return link: see-through gold-bordered pill with the arrow in its own circle. */
export default function BackLink({ to, children, className, onClick }) {
  return (
    <Link
      to={to}
      onClick={onClick}
      className={cn(
        'group inline-flex items-center gap-2.5 rounded-full border border-gold-500/25 bg-white/[0.03] py-1.5 pe-4 ps-1.5 text-sm font-semibold text-sand-200 backdrop-blur-md transition hover:border-gold-500/60 hover:bg-gold-500/10 hover:text-gold-200',
        className,
      )}
    >
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-gold-500/30 bg-gold-500/10 text-gold-300 transition group-hover:-translate-x-0.5 group-hover:border-gold-400 group-hover:bg-gold-500/20 rtl:group-hover:translate-x-0.5">
        <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
      </span>
      <span className="tracking-wide">{children}</span>
    </Link>
  );
}