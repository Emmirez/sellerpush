import { Server } from 'socket.io';
import { parse as parseCookie } from 'cookie';
import { config } from '../config/env.js';
import { resolveSession } from '../services/session.js';
import { Chat } from '../models/support.js';

let io = null;
const onlineStaff = new Map(); // userId -> available flag

export const staffOnline = () => [...onlineStaff.values()].some(Boolean);

export function initSockets(server) {
  io = new Server(server, { cors: { origin: config.clientUrls, credentials: true } });
  io.use(async (socket, next) => {
    try {
      const cookies = parseCookie(socket.handshake.headers.cookie || '');
      const ctx = await resolveSession(cookies.sp_session, { touch: false });
      if (!ctx) return next(new Error('unauthorized'));
      socket.data.user = ctx.user;
      return next();
    } catch (e) { return next(new Error('unauthorized')); }
  });
  io.on('connection', (socket) => {
    const u = socket.data.user;
    const isStaff = ['admin', 'super_admin'].includes(u.role);
    socket.join(`user:${u._id}`);
    if (isStaff) socket.join('staff');
    socket.on('chat:join', async ({ chatId } = {}) => {
      if (!chatId || !/^[a-f0-9]{24}$/i.test(chatId)) return;
      const chat = await Chat.findById(chatId).select('user').lean();
      if (!chat) return;
      if (isStaff || String(chat.user) === String(u._id)) socket.join(`chat:${chatId}`);
    });
    socket.on('chat:leave', ({ chatId } = {}) => socket.leave(`chat:${chatId}`));
    socket.on('disconnect', () => {
      if (isStaff && onlineStaff.has(String(u._id))) {
        const stillConnected = [...(io.sockets.adapter.rooms.get(`user:${u._id}`) || [])].length > 0;
        if (!stillConnected) { onlineStaff.delete(String(u._id)); broadcastStatus(); }
      }
    });
  });
  return io;
}

export function setStaffPresence(userId, online) {
  if (online) onlineStaff.set(String(userId), true); else onlineStaff.delete(String(userId));
  broadcastStatus();
}

function broadcastStatus() { io?.emit('support:status', { online: staffOnline() }); }

export const emitToUser = (userId, event, payload) => io?.to(`user:${userId}`).emit(event, payload);
export const emitToChat = (chatId, event, payload, { exceptInternalForMembers = false } = {}) => {
  if (!io) return;
  if (!exceptInternalForMembers) io.to(`chat:${chatId}`).emit(event, payload);
  else io.to('staff').emit(event, payload); // internal notes go to staff only
};
export const emitToStaff = (event, payload) => io?.to('staff').emit(event, payload);
export const emitToAll = (event, payload) => io?.emit(event, payload);
