import {
  Factory, Cpu, Package, ShoppingBag, Wheat, Cloud, Boxes, Globe2, UserPlus, Wallet, Rocket, BookOpenCheck, ShieldCheck, FileSignature,
  Undo2, Languages, Headset, TrendingUp, BarChart3, Star, Sparkles, Target, Truck, Gem, Layers, CircleDollarSign, Handshake, LineChart,
} from 'lucide-react';

/** Whitelisted icon names that CMS content can reference. */
export const ICONS = {
  Factory, Cpu, Package, ShoppingBag, Wheat, Cloud, Boxes, Globe2, UserPlus, Wallet, Rocket, BookOpenCheck, ShieldCheck, FileSignature,
  Undo2, Languages, Headset, TrendingUp, BarChart3, Star, Sparkles, Target, Truck, Gem, Layers, CircleDollarSign, Handshake, LineChart,
};

export default function DynamicIcon({ name, className = 'h-5 w-5' }) {
  const Icon = ICONS[name] || Sparkles;
  return <Icon className={className} />;
}
