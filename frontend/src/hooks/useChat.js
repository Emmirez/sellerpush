import { useCallback, useEffect, useState } from 'react';
import { api, toFormData } from '../api/client.js';
import { getSocket } from '../services/socket.js';

/** Loads a chat's messages and keeps them live over socket.io. Works for members and staff. */
export function useChat(chatId, { base = '/support/chats' } = {}) {
  const [messages, setMessages] = useState([]);
  const [chat, setChat] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    if (!chatId) return;
    setLoading(true); setError(null);
    try {
      const r = await api.get(`${base}/${chatId}`);
      setChat(r.chat); setMessages(r.messages || []);
      api.post(`${base}/${chatId}/read`).then(() => window.dispatchEvent(new Event('sp:chat-read'))).catch(() => {});
    } catch (e) { setError(e); } finally { setLoading(false); }
  }, [chatId, base]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!chatId) return undefined;
    const s = getSocket();
    s.emit('chat:join', { chatId });
    const onMsg = (m) => {
      if (m.chatId !== chatId) return;
      setMessages((list) => (list.some((x) => x._id === m._id) ? list : [...list, m]));
      api.post(`${base}/${chatId}/read`).then(() => window.dispatchEvent(new Event('sp:chat-read'))).catch(() => {});
    };
    const onRead = (e) => { if (e.chatId === chatId) setMessages((list) => list.map((m) => (new Date(m.createdAt) <= new Date(e.at) && m.senderRole !== e.readerRole ? { ...m, readAt: m.readAt || e.at } : m))); };
    const onChat = (c) => { if (c._id === chatId) setChat((prev) => ({ ...prev, ...c })); };
    s.on('chat:message', onMsg); s.on('chat:read', onRead); s.on('chat:updated', onChat);
    return () => { s.emit('chat:leave', { chatId }); s.off('chat:message', onMsg); s.off('chat:read', onRead); s.off('chat:updated', onChat); };
  }, [chatId, base]);

  const send = useCallback(async (text, files = [], extra = {}) => {
    const body = files.length ? toFormData({ text, attachments: files, ...extra }) : { text, ...extra };
    const r = await api.post(`${base}/${chatId}/messages`, body);
    setMessages((list) => (list.some((x) => x._id === r.message._id) ? list : [...list, r.message]));
    return r.message;
  }, [chatId, base]);

  return { chat, setChat, messages, loading, error, reload: load, send };
}

export function useSupportStatus() {
  const [online, setOnline] = useState(null);
  useEffect(() => {
    api.get('/support/status').then((r) => setOnline(r.online)).catch(() => setOnline(false));
    const s = getSocket();
    const on = (e) => setOnline(e.online);
    s.on('support:status', on);
    return () => s.off('support:status', on);
  }, []);
  return online;
}
