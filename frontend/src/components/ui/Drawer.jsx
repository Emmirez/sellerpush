import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

/** Slide-out drawer. side="start" follows reading direction (left in LTR, right in RTL). */
export default function Drawer({ open, onClose, title, children, footer, side = 'start', width = 'w-[86vw] max-w-sm' }) {
  const { t } = useTranslation();
  const rtl = typeof document !== 'undefined' && document.documentElement.dir === 'rtl';
  const fromLeft = (side === 'start') !== rtl;
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70]">
          <motion.div className="absolute inset-0 bg-black/70 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.aside
            initial={{ x: fromLeft ? '-100%' : '100%' }}
            animate={{ x: 0 }}
            exit={{ x: fromLeft ? '-100%' : '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            className={`absolute top-0 ${fromLeft ? 'left-0' : 'right-0'} flex h-full ${width} flex-col border-gold-500/15 bg-ink-850 shadow-card ${fromLeft ? 'border-r' : 'border-l'}`}
          >
            <div className="flex items-center justify-between px-5 pb-2 pt-5">
              <div>{title}</div>
            <button onClick={onClose} className="grid h-10 w-10 place-items-center rounded-xl border border-gold-500/50 bg-transparent text-gold-300 transition hover:border-gold-400 hover:bg-gold-500/15 hover:text-gold-200 active:scale-95" aria-label={t('ui.closeMenu')}><X className="h-5 w-5" strokeWidth={2.5} /></button>
            </div>
            <div className="flex-1 overflow-y-auto">{children}</div>
            {footer && <div className="border-t border-gold-500/10 p-4">{footer}</div>}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
