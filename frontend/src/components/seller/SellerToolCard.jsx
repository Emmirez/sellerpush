import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Lock } from 'lucide-react';

export default function SellerToolCard({ tool, unlocked, onLocked }) {
  const { t } = useTranslation();
  const Icon = tool.icon;
  const inner = (
    <>
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-gold-500/20 bg-ink-900 text-gold-300"><Icon className="h-5 w-5" /></span>
      <div className="flex-1">
        <h4 className="text-lg font-bold">{t(tool.label)}</h4>
        <p className="mt-0.5 text-sm text-sand-400">{t(tool.desc)}</p>
        {unlocked ? (
          <span className="mt-3 inline-flex items-center gap-1 text-xs font-extrabold uppercase tracking-wider text-profit">{t('seller.openTool')} <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" /></span>
        ) : (
          <span className="mt-3 inline-flex items-center gap-2 rounded-lg bg-ink-600/60 px-3 py-1.5 text-xs font-extrabold uppercase tracking-wider text-sand-300"><Lock className="h-3.5 w-3.5" />{t('seller.upgradeToUnlock')}</span>
        )}
      </div>
    </>
  );
  const cls = `flex h-full gap-4 rounded-3xl border p-5 text-start transition ${unlocked ? 'border-profit/25 bg-ink-800 hover:border-profit/50' : 'border-dashed border-gold-600/40 bg-ink-800/70 hover:border-gold-400/60'}`;
  return (
    <motion.div whileHover={{ y: -3 }} className="h-full">
      {unlocked ? <Link to={`/dashboard/seller-tools/${tool.key}`} className={cls}>{inner}</Link> : <button type="button" onClick={() => onLocked(tool)} className={`${cls} w-full`}>{inner}</button>}
    </motion.div>
  );
}
