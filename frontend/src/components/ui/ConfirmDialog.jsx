import { useTranslation } from 'react-i18next';
import { AlertTriangle } from 'lucide-react';
import Modal from './Modal.jsx';
import { Spinner } from './States.jsx';

export default function ConfirmDialog({ open, onClose, onConfirm, title, message, confirmLabel, danger = false, busy = false, children }) {
  const { t } = useTranslation();
  return (
    <Modal
      open={open}
      onClose={busy ? undefined : onClose}
      size="sm"
      title={title}
      footer={
        <>
          <button className="btn-ghost" onClick={onClose} disabled={busy}>{t('common.cancel')}</button>
          <button className={danger ? 'btn-danger' : 'btn-gold'} onClick={onConfirm} disabled={busy}>
            {busy && <Spinner className="h-4 w-4 text-current" />}{confirmLabel || t('common.confirm')}
          </button>
        </>
      }
    >
      <div className="flex gap-3">
        {danger && <AlertTriangle className="h-5 w-5 shrink-0 text-loss" />}
        <div className="space-y-3 text-sm text-sand-300">{message && <p>{message}</p>}{children}</div>
      </div>
    </Modal>
  );
}
