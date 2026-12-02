import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Crown, MessagesSquare, UserPlus } from 'lucide-react';
import { api } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { useChat } from '../../../hooks/useChat.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { PageHeader, Tabs } from '../../../components/ui/Misc.jsx';
import { AsyncBlock, EmptyState } from '../../../components/ui/States.jsx';
import StatusBadge from '../../../components/ui/StatusBadge.jsx';
import ChatThread from '../../../components/support/ChatThread.jsx';
import { timeAgo, cn } from '../../../utils/format.js';
import SelectControl from '../../../components/ui/Select.jsx';
import AsyncButton from '../../../components/ui/AsyncButton.jsx';

/** Plan the member picked before contacting support, with a one-click way to activate it. */
function UpgradeRequest({ chat }) {
  const u = chat.upgrade;
  const enough = u.memberAvailableUsd >= u.priceUsd;
  const note = `Agreed in support chat with @${chat.username}`;
  return (
    <div className="mt-4 rounded-2xl border border-gold-500/30 bg-gold-500/10 p-3">
      <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gold-300"><Crown className="h-3.5 w-3.5" />Upgrade request</p>
      <p className="mt-1.5 font-bold">{u.planName}</p>
      <p className="text-sm text-sand-300">${Number(u.priceUsd).toFixed(2)} · {u.durationDays} days</p>
      <p className={cn('mt-1 text-xs', enough ? 'text-profit' : 'text-loss')}>Available balance: ${Number(u.memberAvailableUsd).toFixed(2)}{enough ? '' : ' — not enough'}</p>
      <Link to={`/admin/members/${chat.userId}?activatePlan=${u.planId}&note=${encodeURIComponent(note)}`} className="btn-gold btn-sm mt-3 w-full"><Crown className="h-4 w-4" />Activate this plan</Link>
    </div>
  );
}

/** Staff live-chat console: queue, assignment, statuses, internal notes, member history. */
export default function AdminSupport() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [filter, setFilter] = useState('waiting');
  const queue = useApi(() => api.get('/admin/support/chats', { status: filter === 'all' ? undefined : filter, mine: filter === 'mine' ? 1 : undefined }), [filter]);
  const active = params.get('chat');
  const { chat, setChat, messages, loading, error, reload, send } = useChat(active, { base: '/admin/support/chats' });
  const [presence, setPresence] = useState(null);

  const update = async (body) => { try { const r = await api.patch(`/admin/support/chats/${active}`, body); setChat(r.chat); queue.reload(); } catch (e) { toast.error(e); } };
  const goOnline = async (online) => { try { await api.post('/admin/support/presence', { online }); setPresence(online); } catch (e) { toast.error(e); } };

  return (
    <div>
      <PageHeader icon={MessagesSquare} title="Live chat" actions={<>
        <AsyncButton className={cn('btn-sm', presence ? 'btn-gold' : 'btn-outline')} onClick={() => goOnline(!presence)}>{presence ? 'You are online' : 'Go online'}</AsyncButton>
      </>} />
      <div className="card grid h-[calc(100dvh-12rem)] min-h-[560px] overflow-hidden lg:grid-cols-[320px_1fr_280px]">
        <aside className="flex min-h-0 flex-col border-e border-white/5">
          <div className="border-b border-white/5 p-3"><Tabs tabs={[{ value: 'waiting', label: 'Waiting' }, { value: 'mine', label: 'Mine' }, { value: 'active', label: 'Active' }, { value: 'all', label: 'All' }]} value={filter} onChange={setFilter} /></div>
          <div className="flex-1 overflow-y-auto">
            <AsyncBlock loading={queue.loading && !queue.data} error={queue.error} onRetry={queue.reload} empty={!queue.data?.items?.length} emptyProps={{ title: 'Queue empty' }}>
              {queue.data?.items?.map((c) => (
                <button key={c._id} onClick={() => setParams({ chat: c._id })} className={cn('flex w-full flex-col gap-1 border-b border-white/5 px-4 py-3 text-start hover:bg-white/5', active === c._id && 'bg-gold-500/10')}>
                  <div className="flex items-center justify-between"><span className="font-bold">@{c.username}</span><StatusBadge status={c.status} /></div>
                  <p className="text-xs capitalize text-gold-300">{c.topic}{c.depositReference && ` · ${c.depositReference}`}{c.planName && <span className="normal-case"> · {c.planName}</span>}</p>
                  <p className="line-clamp-1 text-xs text-sand-400">{c.lastMessage}</p>
                  <p className="text-[10px] text-sand-600">{timeAgo(c.updatedAt)}{c.agentName && ` · ${c.agentName}`}{c.unread > 0 && <span className="ms-2 rounded-full bg-gold-500 px-1.5 text-ink-900">{c.unread}</span>}</p>
                </button>
              ))}
            </AsyncBlock>
          </div>
        </aside>
        <section className="flex min-h-0 flex-col">
          {!active ? <EmptyState icon={MessagesSquare} title="Select a conversation" /> : (
            <AsyncBlock loading={loading && !messages.length} error={error} onRetry={reload}>
              <header className="flex flex-wrap items-center gap-2 border-b border-white/5 p-3">
                <p className="flex-1 font-bold">@{chat?.username} · <span className="capitalize text-sand-400">{chat?.topic}</span></p>
                {!chat?.agentId && <button className="btn-gold btn-sm" onClick={() => update({ assignToMe: true })}><UserPlus className="h-4 w-4" />Assign to me</button>}
                <div className="w-36"><SelectControl size="sm" value={chat?.status || ''} onChange={(e) => update({ status: e.target.value })} aria-label="Status" options={['waiting', 'active', 'resolved', 'closed'].map((s) => ({ value: s, label: s[0].toUpperCase() + s.slice(1) }))} /></div>
              </header>
              <div className="min-h-0 flex-1"><ChatThread messages={messages} onSend={send} viewerRole="staff" allowInternal /></div>
            </AsyncBlock>
          )}
        </section>
        <aside className="hidden min-h-0 overflow-y-auto border-s border-white/5 p-4 lg:block">
          {chat && (
            <>
              <p className="text-xs font-bold uppercase tracking-wider text-sand-500">Member</p>
              <Link to={`/admin/members/${chat.userId}`} className="mt-1 block font-bold hover:text-gold-300">{chat.memberName}</Link>
              <p className="text-xs text-sand-500">KYC: {chat.memberKyc}</p>
              {chat.depositId && <Link to="/admin/deposits" className="btn-outline btn-sm mt-3 w-full">Open deposit {chat.depositReference}</Link>}
              {chat.upgrade && <UpgradeRequest chat={chat} />}
              <p className="mt-5 text-xs font-bold uppercase tracking-wider text-sand-500">Previous conversations</p>
              <ul className="mt-2 space-y-1">{(chat.previous || []).map((p) => <li key={p._id}><button className="w-full rounded-lg px-2 py-1.5 text-start text-xs hover:bg-white/5" onClick={() => setParams({ chat: p._id })}><span className="capitalize">{p.topic}</span> · {timeAgo(p.updatedAt)}</button></li>)}</ul>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
