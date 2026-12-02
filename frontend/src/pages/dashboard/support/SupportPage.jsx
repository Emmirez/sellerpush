import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Headset, MessageCircle, Plus, Ticket } from 'lucide-react';
import { api, toFormData } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { useChat, useSupportStatus } from '../../../hooks/useChat.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { CopyButton, FileDrop, PageHeader, Tabs } from '../../../components/ui/Misc.jsx';
import { AsyncBlock, EmptyState, Spinner } from '../../../components/ui/States.jsx';
import { Input, Select, Textarea } from '../../../components/ui/Field.jsx';
import Modal from '../../../components/ui/Modal.jsx';
import StatusBadge from '../../../components/ui/StatusBadge.jsx';
import ChatThread from '../../../components/support/ChatThread.jsx';
import CountBadge from '../../../components/ui/CountBadge.jsx';
import { useSupportUnreadSplit } from '../../../hooks/useChatUnread.js';
import { formatDateTime, timeAgo, cn } from '../../../utils/format.js';

const TOPICS = ['general', 'deposit', 'withdrawal', 'upgrade', 'account', 'verification'];
/** English labels are used by the admin ticket queue; members see `support.tc_<key>` translations. */
export const TICKET_CATEGORIES = [['account', 'Account'], ['deposits', 'Deposits'], ['withdrawals', 'Withdrawals'], ['investments', 'Investments'], ['transfers', 'Transfers'], ['referral_dispute', 'Referral reward dispute'], ['kyc', 'Verification'], ['seller_tools', 'Seller tools'], ['technical', 'Technical issue'], ['other', 'Other']];

function LiveChat() {
  const { t, i18n } = useTranslation();
  const topicLabel = (k) => t(`support.t_${k}`, { defaultValue: k });
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const online = useSupportStatus();
  const chats = useApi(() => api.get('/support/chats'), []);
  const active = params.get('chat') || chats.data?.chats?.[0]?._id;
  const { chat, messages, loading, error, reload, send } = useChat(active);
  const [newOpen, setNewOpen] = useState(false);
  const [topic, setTopic] = useState('general');
  const [busy, setBusy] = useState(false);

  const start = async () => {
    setBusy(true);
    try { const r = await api.post('/support/chats', { topic }); setNewOpen(false); chats.reload(); setParams({ tab: 'chat', chat: r.chat._id }); } catch (e) { toast.error(e); } finally { setBusy(false); }
  };

  return (
    <div className="card grid h-[calc(100dvh-16rem)] min-h-[520px] overflow-hidden lg:grid-cols-[300px_1fr]">
      <aside className={cn('flex min-h-0 flex-col border-e border-white/5', active && 'hidden lg:flex')}>
        <div className="flex items-center justify-between border-b border-white/5 p-4">
          <span className={cn('flex items-center gap-2 text-xs font-bold', online ? 'text-profit' : 'text-sand-500')}><span className={cn('h-2 w-2 rounded-full', online ? 'bg-profit' : 'bg-sand-600')} />{online ? t('support.online') : t('support.offline')}</span>
          <button className="btn-gold btn-sm" onClick={() => setNewOpen(true)} aria-label={t('support.newConversation')}><Plus className="h-4 w-4" /></button>
        </div>
        <div className="flex-1 overflow-y-auto">
          {!chats.data?.chats?.length ? <EmptyState icon={MessageCircle} title={t('support.noConversations')} /> : chats.data.chats.map((c) => (
            <button key={c._id} onClick={() => setParams({ tab: 'chat', chat: c._id })} className={cn('flex w-full flex-col gap-1 border-b border-white/5 px-4 py-3 text-start hover:bg-white/5', active === c._id && 'bg-gold-500/10')}>
              <div className="flex items-center justify-between"><span className="font-bold">{topicLabel(c.topic)}</span><StatusBadge status={c.status} /></div>
              <p className="line-clamp-1 text-xs text-sand-400">{c.lastMessage || t('support.noMessages')}</p>
              <p className="text-[10px] text-sand-600">{timeAgo(c.updatedAt, i18n.language)}{c.unread > 0 && <span className="ms-2 rounded-full bg-gold-500 px-1.5 text-ink-900">{c.unread}</span>}</p>
            </button>
          ))}
        </div>
      </aside>
      <section className={cn('flex min-h-0 flex-col', !active && 'hidden lg:flex')}>
        {!active ? <EmptyState icon={Headset} title={t('support.startConversation')} action={<button className="btn-gold btn-sm" onClick={() => setNewOpen(true)}>{t('support.newConversation')}</button>} /> : (
          <>
            <header className="flex items-center gap-3 border-b border-white/5 p-4">
              <button className="btn-ghost btn-sm lg:hidden" onClick={() => setParams({ tab: 'chat' })}>←</button>
              <div className="flex-1"><p className="font-bold">{chat?.topic ? topicLabel(chat.topic) : t('support.conversation')}</p>
                <p className="text-xs text-sand-500">{chat?.agentName ? t('support.withAgent', { name: chat.agentName }) : t('support.waiting')}{chat?.reference && <> · <span className="font-mono">{chat.reference}</span></>}</p></div>
              {chat?.status && <StatusBadge status={chat.status} />}
            </header>
            <AsyncBlock loading={loading && !messages.length} error={error} onRetry={reload}>
              <div className="min-h-0 flex-1">
                <ChatThread messages={messages} onSend={send} disabled={chat?.status === 'closed'} disabledText={t('support.closedText', { date: formatDateTime(chat?.closedAt, i18n.language) })} />
              </div>
            </AsyncBlock>
          </>
        )}
      </section>
      <Modal open={newOpen} onClose={() => setNewOpen(false)} title={t('support.newConversation')} footer={<><button className="btn-ghost" onClick={() => setNewOpen(false)}>{t('common.cancel')}</button><button className="btn-gold" onClick={start} disabled={busy}>{busy && <Spinner className="h-4 w-4 text-current" />}{t('support.startChat')}</button></>}>
        <Select label={t('support.helpWith')} value={topic} onChange={(e) => setTopic(e.target.value)} options={TOPICS.map((value) => ({ value, label: topicLabel(value) }))} />
        <p className="mt-3 text-xs text-sand-500">{t('support.queuedNote')}</p>
      </Modal>
    </div>
  );
}

function Tickets() {
  const { t, i18n } = useTranslation();
  const catLabel = (k) => t(`support.tc_${k}`, { defaultValue: k });
  const toast = useToast();
  const list = useApi(() => api.get('/support/tickets'), []);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ subject: '', category: 'account', description: '' });
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (f.subject.trim().length < 4 || f.description.trim().length < 10) { toast.error(t('support.needSubject')); return; }
    setBusy(true);
    try { const r = await api.post('/support/tickets', toFormData({ ...f, attachments: files })); toast.success(t('support.ticketCreated', { reference: r.ticket.reference })); setOpen(false); setF({ subject: '', category: 'account', description: '' }); setFiles([]); list.reload(); } catch (e) { toast.error(e); } finally { setBusy(false); }
  };
  return (
    <div>
      <div className="mb-4 flex justify-end"><button className="btn-gold" onClick={() => setOpen(true)}><Plus className="h-4 w-4" />{t('support.newTicket')}</button></div>
      <AsyncBlock loading={list.loading} error={list.error} onRetry={list.reload} empty={!list.data?.tickets?.length} emptyProps={{ icon: Ticket, title: t('support.noTickets') }}>
        <div className="card overflow-x-auto">
          <table className="table-base"><thead><tr><th>{t('support.reference')}</th><th>{t('support.subject')}</th><th>{t('support.category')}</th><th>{t('support.updated')}</th><th>{t('support.status')}</th></tr></thead>
            <tbody>{list.data?.tickets?.map((tk) => (
              <tr key={tk._id} className="hover:bg-white/[0.03]">
                <td><span className="flex items-center gap-1 font-mono text-xs">{tk.reference}<CopyButton text={tk.reference} /></span></td>
                <td><Link to={`/dashboard/support/tickets/${tk._id}`} className="inline-flex items-center gap-2 font-bold hover:text-gold-300">{tk.subject}{tk.unreadMember > 0 && <span className="chip border border-gold-500/40 bg-gold-500/10 text-gold-200">{t('support.newReply')}</span>}</Link></td>
                <td>{catLabel(tk.category)}</td><td>{formatDateTime(tk.updatedAt, i18n.language)}</td><td><StatusBadge status={tk.status} /></td>
              </tr>))}</tbody></table>
        </div>
      </AsyncBlock>
      <Modal open={open} onClose={() => setOpen(false)} title={t('support.newSupportTicket')} footer={<><button className="btn-ghost" onClick={() => setOpen(false)}>{t('common.cancel')}</button><button className="btn-gold" onClick={submit} disabled={busy}>{busy && <Spinner className="h-4 w-4 text-current" />}{t('common.submit')}</button></>}>
        <div className="space-y-3">
          <Input label={t('support.subject')} value={f.subject} maxLength={140} onChange={(e) => setF({ ...f, subject: e.target.value })} />
          <Select label={t('support.category')} value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} options={TICKET_CATEGORIES.map(([value]) => ({ value, label: catLabel(value) }))} />
          <Textarea label={t('support.description')} value={f.description} maxLength={5000} onChange={(e) => setF({ ...f, description: e.target.value })} />
          <FileDrop files={files} onChange={setFiles} />
        </div>
      </Modal>
    </div>
  );
}

export default function SupportPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
   const tab = params.get('tab') || (params.get('chat') ? 'chat' : 'chat');
  const unread = useSupportUnreadSplit();
  const tabLabel = (text, n) => <span className="flex items-center gap-2">{text}<CountBadge count={n} /></span>;
  return (
    <div>
      <PageHeader icon={Headset} title={t('nav.support')} subtitle={t('support.subtitle')} />
      <Tabs className="mb-5 w-fit" value={tab} onChange={(v) => setParams({ tab: v })} tabs={[{ value: 'chat', label: tabLabel(t('support.liveChat'), unread.chats), icon: MessageCircle }, { value: 'tickets', label: tabLabel(t('support.tickets'), unread.tickets), icon: Ticket }]} />
      {tab === 'tickets' ? <Tickets /> : <LiveChat />}
    </div>
  );
}
