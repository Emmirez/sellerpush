import { useState } from 'react';
import Modal from '../ui/Modal.jsx';
import { Input } from '../ui/Field.jsx';
import { FileDrop } from '../ui/Misc.jsx';
import { Spinner } from '../ui/States.jsx';
import { api, toFormData } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useTranslation } from 'react-i18next';

/** Payment evidence never credits the wallet by itself — Finance verifies actual receipt (spec §13). */
export default function DepositEvidenceModal({ open, onClose, deposit, onDone }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [reference, setReference] = useState('');
  const [amount, setAmount] = useState('');
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!reference.trim()) { toast.error(t('deposit.enterReference')); return; }
    if (!files.length) { toast.error(t('deposit.attachProof')); return; }
    setBusy(true);
    try {
      await api.post(`/deposits/${deposit._id}/evidence`, toFormData({ paymentReference: reference.trim(), paidAmount: amount || undefined, evidence: files }));
      toast.success(t('deposit.evidenceSubmitted'));
      onClose(); onDone?.();
    } catch (e) { toast.error(e); } finally { setBusy(false); }
  };

  return (
    <Modal open={open} onClose={onClose} title={t('money.uploadEvidence')} subtitle={deposit?.reference}
      footer={<><button className="btn-ghost" onClick={onClose}>{t('common.cancel')}</button><button className="btn-gold" onClick={submit} disabled={busy}>{busy && <Spinner className="h-4 w-4 text-current" />}{t('common.submit')}</button></>}>
      <div className="space-y-4">
        <Input label={t('money.paymentReference')} value={reference} onChange={(e) => setReference(e.target.value)} hint={t('deposit.referenceHint')} />
        <Input label={t('deposit.amountPaid', { currency: deposit?.originalCurrency || 'USD' })} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} />
        <FileDrop files={files} onChange={setFiles} label={t('deposit.proof')} />
      </div>
    </Modal>
  );
}
