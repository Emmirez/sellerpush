import { useState } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '../../utils/format.js';

/** Uses the official logo at public/logo.png. Falls back to a wordmark only if the file is missing. */
export default function Logo({ to = '/', size = 'md', showText = true, className = '' }) {
  const [failed, setFailed] = useState(false);
  const h = { sm: 'h-8', md: 'h-10', lg: 'h-14' }[size];
  return (
    <Link to={to} className={cn('flex items-center gap-2.5', className)} aria-label="SellerPush home">
      {!failed ? (
        <img src="/logo.png" alt="SellerPush" className={cn(h, 'w-auto object-contain')} onError={() => setFailed(true)} />
      ) : (
        <span className={cn(h, 'grid aspect-square place-items-center rounded-xl bg-gradient-to-b from-gold-300 to-gold-500 font-display text-xl font-extrabold text-ink-900')}>S</span>
      )}
      {showText && failed && (
        <span className="font-display text-xl font-extrabold tracking-tight">
          Seller<span className="text-gold-400">Push</span>
        </span>
      )}
    </Link>
  );
}
