import { ArrowDownLeft, ArrowDownToLine, ArrowUpRight, BadgeDollarSign, CalendarCheck2, CreditCard, Gift, Layers, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { cn } from '../../utils/format.js';

const MAP = {
  deposit: [BadgeDollarSign, 'text-profit bg-profit/10'],
  withdrawal: [ArrowDownToLine, 'text-loss bg-loss/10'],
  investment: [Layers, 'text-sky-300 bg-sky-500/10'],
  investment_refund: [RotateCcw, 'text-sky-300 bg-sky-500/10'],
  transfer_out: [ArrowUpRight, 'text-gold-300 bg-gold-500/10'],
  transfer_in: [ArrowDownLeft, 'text-profit bg-profit/10'],
  transfer: [ArrowUpRight, 'text-gold-300 bg-gold-500/10'],
  referral_bonus: [Gift, 'text-fuchsia-300 bg-fuchsia-500/10'],
  referral_transfer: [Gift, 'text-fuchsia-300 bg-fuchsia-500/10'],
  payout: [CalendarCheck2, 'text-profit bg-profit/10'],
  subscription: [CreditCard, 'text-gold-300 bg-gold-500/10'],
  adjustment: [SlidersHorizontal, 'text-sand-300 bg-white/5'],
  reversal: [RotateCcw, 'text-loss bg-loss/10'],
};

export default function TxIcon({ kind, className = '' }) {
  const [Icon, tone] = MAP[kind] || [SlidersHorizontal, 'text-sand-300 bg-white/5'];
  return <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-xl', tone, className)}><Icon className="h-5 w-5" /></span>;
}
