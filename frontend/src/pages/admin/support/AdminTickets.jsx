import { useState } from 'react';
import { Ticket } from 'lucide-react';
import { api, toFormData } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { PageHeader } from '../../../components/ui/Misc.jsx';
import { AsyncBlock } from '../../../components/ui/States.jsx';
import Drawer from '../../../components/ui/Drawer.jsx';
import StatusBadge from '../../../components/ui/StatusBadge.jsx';
import AdminTable from '../../../components/admin/AdminTable.jsx';
import ChatThread from '../../../components/support/ChatThread.jsx';
import { TICKET_CATEGORIES } from '../../dashboard/support/SupportPage.jsx';
import { formatDateTime } from '../../../utils/format.js';
import SelectControl from '../../../components/ui/Select.jsx';

const STATUSES = ['open', 'assigned', 'in_progress', 'awaiting_user', 'resolved', 'closed'];

function TicketDrawer({ id, onClose, onChanged }) {
  const toast = useToast();
  const { data, setData, loading, error, reload } = useApi(() => (id ? api.get(`/admin/tickets/${id}`) : Promise.resolve(null)), [id]);
  const tk = data?.ticket;
  const update = async (body) => { try { const r = await api.patch(`/admin/tickets/${id}`, body); setData((d) => ({ ...d, ticket: r.ticket })); onChanged(); } catch (e) { toast.error(e); } };
  const send = async (text, files, extra) => {
    const r = await api.post(`/admin/tickets/${id}/replies`, files.length ? toFormData({ text, attachments: files, ...extra }) : { text, ...extra });
    setData((d) => ({ ...d, replies: [...d.replies, r.reply], ticket: r.ticket || d.ticket })); onChanged();
  };
  return (
    <Drawer open={!!id} onClose={onClose} side="end" width="w-full max-w-2xl" title={<span className="font-display text-xl font-bold">{tk?.reference}</span>}>
      <AsyncBlock loading={loading} error={error} onRetry={reload} empty={!tk}>
        {tk && (
          <div className="flex h-[calc(100dvh-5rem)] flex-col">
            <div className="space-y-2 border-b border-white/5 px-5 pb-3">
              <p className="text-lg font-bold">{tk.subject}</p>
              <p className="text-xs text-sand-500">@{tk.username} · {TICKET_CATEGORIES.find((c) => c[0] === tk.category)?.[1]} · {formatDateTime(tk.createdAt)}</p>
              <div className="flex flex-wrap gap-2">
                <div className="w-44"><SelectControl size="sm" value={tk.status} onChange={(e) => update({ status: e.target.value })} aria-label="Status" options={STATUSES.map((s) => ({ value: s, label: s.replace(/_/g, ' ') }))} /></div>
                <div className="w-44"><SelectControl size="sm" value={tk.assigneeId || ''} onChange={(e) => update({ assigneeId: e.target.value || null })} aria-label="Assignee" placeholder="Unassigned" options={(data.staff || []).map((s) => ({ value: s._id, label: s.name }))} /></div>
              </div>
            </div>
            <div className="min-h-0 flex-1">
              <ChatThread viewerRole="staff" allowInternal onSend={send}
                messages={[{ _id: 'desc', senderRole: 'member', senderName: `@${tk.username}`, text: tk.description, attachments: tk.attachments, createdAt: tk.createdAt }, ...(data.replies || [])]} />
            </div>
          </div>
        )}
      </AsyncBlock>
    </Drawer>
  );
}

export default function AdminTickets() {
  const [openId, setOpenId] = useState(null);
  const [rk, setRk] = useState(0);
  return (
    <div>
      <PageHeader icon={Ticket} title="Support tickets" />
      <AdminTable endpoint="/admin/tickets" refreshKey={rk} onRowClick={(r) => setOpenId(r._id)}
        filters={[{ key: 'status', label: 'Status', options: STATUSES.map((s) => [s, s.replace(/_/g, ' ')]) }, { key: 'category', label: 'Category', options: TICKET_CATEGORIES }, { key: 'mine', label: 'Assignee', options: [['1', 'Assigned to me'], ['none', 'Unassigned']] }]}
        columns={[
          { key: 'r', label: 'Reference', render: (r) => <span className="font-mono text-xs">{r.reference}</span> }, { key: 's', label: 'Subject', render: (r) => <span className="font-bold">{r.subject}</span> },
          { key: 'u', label: 'Member', render: (r) => `@${r.username}` }, { key: 'c', label: 'Category', render: (r) => TICKET_CATEGORIES.find((c) => c[0] === r.category)?.[1] },
          { key: 'a', label: 'Assignee', render: (r) => r.assigneeName || '—' }, { key: 'up', label: 'Updated', render: (r) => formatDateTime(r.updatedAt) }, { key: 'st', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ]} />
      <TicketDrawer id={openId} onClose={() => setOpenId(null)} onChanged={() => setRk((k) => k + 1)} />
    </div>
  );
}
