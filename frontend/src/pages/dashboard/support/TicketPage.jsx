import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { api, toFormData } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { AsyncBlock } from '../../../components/ui/States.jsx';
import StatusBadge from '../../../components/ui/StatusBadge.jsx';
import ChatThread from '../../../components/support/ChatThread.jsx';
import { CopyButton } from '../../../components/ui/Misc.jsx';
import { useTranslation } from 'react-i18next';
import BackLink from '../../../components/ui/BackLink.jsx';

export default function TicketPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const { data, setData, loading, error, reload } = useApi(() => api.get(`/support/tickets/${id}`), [id]);
  const tk = data?.ticket;
  // Opening the ticket marks Support's replies as read, so refresh the menu badge
  useEffect(() => { if (data) window.dispatchEvent(new Event('sp:chat-read')); }, [data?.ticket?._id]); // eslint-disable-line react-hooks/exhaustive-deps
  const send = async (text, files) => {
    const r = await api.post(`/support/tickets/${id}/replies`, files.length ? toFormData({ text, attachments: files }) : { text });
    setData((d) => ({ ...d, ticket: r.ticket || d.ticket, replies: [...d.replies, r.reply] }));
  };
  return (
    <div>
     <BackLink to="/dashboard/support?tab=tickets" className="mb-5">{t('support.tickets')}</BackLink> 
      <AsyncBlock loading={loading} error={error} onRetry={reload} empty={!tk}>
        {tk && (
          <div className="card flex h-[calc(100dvh-14rem)] min-h-[480px] flex-col overflow-hidden">
            <header className="border-b border-white/5 p-5">
              <div className="flex flex-wrap items-center gap-2"><h1 className="text-2xl font-bold">{tk.subject}</h1><StatusBadge status={tk.status} /></div>
              <p className="mt-1 flex items-center gap-1 font-mono text-xs text-sand-500">{tk.reference}<CopyButton text={tk.reference} /></p>
            </header>
            <div className="min-h-0 flex-1">
              <ChatThread messages={[{ _id: 'desc', senderRole: 'member', senderName: 'You', text: tk.description, attachments: tk.attachments, createdAt: tk.createdAt }, ...(data.replies || [])]}
                onSend={send} disabled={tk.status === 'closed'} disabledText="This ticket is closed. Open a new ticket if you need more help." />
            </div>
          </div>
        )}
      </AsyncBlock>
    </div>
  );
}
