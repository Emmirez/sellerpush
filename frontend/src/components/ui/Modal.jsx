import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { cn } from '../../utils/format.js';
import { useTranslation } from 'react-i18next';

/** Bottom sheet on mobile, centred dialog on larger screens. */
export default function Modal({ open, onClose, title, subtitle, children, footer, size = 'md', dismissable = true }) {
  const { t } = useTranslation();
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape' && dismissable) onClose?.(); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [open, onClose, dismissable]);

  const width = { sm: 'sm:max-w-md', md: 'sm:max-w-lg', lg: 'sm:max-w-2xl', xl: 'sm:max-w-4xl' }[size];

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => dismissable && onClose?.()} />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={typeof title === 'string' ? title : undefined}
            initial={{ y: 40, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 40, opacity: 0, scale: 0.98 }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            className={cn('relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-gold-500/20 bg-ink-800 shadow-card sm:rounded-3xl', width)}
          >
            <div className="mx-auto mt-2 h-1.5 w-12 rounded-full bg-white/10 sm:hidden" />
            {(title || dismissable) && (
              <div className="flex items-start justify-between gap-4 px-5 pb-2 pt-4 sm:px-6 sm:pt-6">
                <div>
                  {title && <h3 className="text-2xl font-bold">{title}</h3>}
                  {subtitle && <p className="mt-1 text-sm text-sand-400">{subtitle}</p>}
                </div>
                {dismissable && (
                  <button onClick={onClose} className="rounded-xl p-2 text-sand-400 hover:bg-white/5 hover:text-sand-100" aria-label={t('common.close')}><X className="h-5 w-5" /></button>
                )}
              </div>
            )}
            <div className="flex-1 overflow-y-auto px-5 pb-5 sm:px-6">{children}</div>
            {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-white/5 px-5 py-4 pb-safe sm:px-6">{footer}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
