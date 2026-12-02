import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { api } from '../api/client.js';
import { getSocket } from '../services/socket.js';

/**
 * Unread count for the Support menu badges. One shared counter per scope:
 *  - 'member': Support replies waiting for the member (live chat messages + ticket replies)
 *  - 'staff':  member messages waiting for the support team
 * Updates instantly over the socket, when a chat is opened, on page change, and every 30s as a fallback.
 */
const URL = { member: '/support/unread-count', staff: '/admin/support/unread-count' };
const EVENTS = { member: ['notification', 'chat:message'], staff: ['chat:new', 'chat:activity', 'chat:message'] };
const stores = {};
const store = (scope) => (stores[scope] ||= { count: 0, detail: {}, subs: new Set(), timer: null, handler: null, inflight: null });

function publish(scope, r) { const s = store(scope); s.count = r.count || 0; s.detail = r; s.subs.forEach((f) => f(s.count)); s.detailSubs?.forEach((f) => f()); }
function refresh(scope) {
  const s = store(scope);
  if (!s.inflight) s.inflight = api.get(URL[scope]).then((r) => publish(scope, r)).catch(() => {}).finally(() => { s.inflight = null; });
  return s.inflight;
}
function start(scope) {
  const s = store(scope);
  s.handler = () => setTimeout(() => refresh(scope), 400);
  const sock = getSocket();
  EVENTS[scope].forEach((e) => sock.on(e, s.handler));
  window.addEventListener('sp:chat-read', s.handler);
  s.timer = setInterval(() => refresh(scope), 30000);
}
function stop(scope) {
  const s = store(scope);
  const sock = getSocket();
  EVENTS[scope].forEach((e) => sock.off(e, s.handler));
  window.removeEventListener('sp:chat-read', s.handler);
  clearInterval(s.timer); s.timer = null;
}

export function useChatUnread(scope = 'member', enabled = true) {
  const s = store(scope);
  const [count, setCount] = useState(s.count);
  const { pathname } = useLocation();
  useEffect(() => {
    if (!enabled) return undefined;
    s.subs.add(setCount); setCount(s.count);
    if (s.subs.size === 1) start(scope);
    return () => { s.subs.delete(setCount); if (!s.subs.size) stop(scope); };
  }, [scope, enabled]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (enabled) refresh(scope); }, [scope, enabled, pathname]);
  return enabled ? count : 0;
}

/** Member split for the Support page tabs: { chats, tickets }. Re-renders whenever the split changes. */
export function useSupportUnreadSplit() {
  const count = useChatUnread('member');
  const s = store('member');
  const [detail, setDetail] = useState(s.detail);
  useEffect(() => {
    const f = () => setDetail(s.detail);
    s.detailSubs ||= new Set(); s.detailSubs.add(f); f();
    return () => s.detailSubs.delete(f);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return { chats: detail.chats || 0, tickets: detail.tickets || 0, count };
}