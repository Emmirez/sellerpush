import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Modal from '../ui/Modal.jsx';
import { Textarea, Select } from '../ui/Field.jsx';
import { FileDrop } from '../ui/Misc.jsx';
import { Spinner } from '../ui/States.jsx';
import { api, toFormData } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useTranslation } from 'react-i18next';

const REASONS = ['not_received', 'wrong_amount', 'unauthorised', 'duplicate', 'other'];

/** Report Transaction (spec §25). Image and PDF evidence only. */
export default function DisputeModal({ open, onClose, transaction }) {
  const { t } = useTranslation();
  const toast = useToast();
  const nav = useNavigate();
  const [reason, setReason] = useState('not_received');
  const [description, setDescription] = useState('');
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (description.trim().length < 10) { toast.error(t('disputes.describe')); return; }
    setBusy(true);
    try {
      const { dispute } = await api.post('/disputes', toFormData({ transactionId: transaction?._id, reason, description, evidence: files }));
      toast.success(t('disputes.submitted', { reference: dispute.reference }));
      onClose(); setDescription(''); setFiles([]);
      nav('/dashboard/disputes');
    } catch (e) { toast.error(e); } finally { setBusy(false); }
  };

  return (
    <Modal open={open} onClose={onClose} title={t('money.reportTransaction')} subtitle={transaction?.reference}
      footer={<><button className="btn-ghost" onClick={onClose}>{t('common.cancel')}</button><button className="btn-gold" onClick={submit} disabled={busy}>{busy && <Spinner className="h-4 w-4 text-current" />}{t('pp.submitReport')}</button></>}>
      <div className="space-y-4">
        <Select label={t('disputes.reason')} value={reason} onChange={(e) => setReason(e.target.value)} options={REASONS.map((value) => ({ value, label: t(`disputes.r_${value}`) }))} />
        <Textarea label={t('disputes.whatHappened')} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={3000} />
        <FileDrop files={files} onChange={setFiles} label={t('disputes.attach')} />
        <p className="text-xs text-sand-500">{t('disputes.preferTalk')}</p>
      </div>
    </Modal>
  );
}
