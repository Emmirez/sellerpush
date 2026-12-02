import { io } from 'socket.io-client';

let socket = null;

/** Single shared socket. Auth uses the same httpOnly session cookie as the REST API. */
export function getSocket() {
  if (!socket) {
    socket = io(import.meta.env.VITE_SOCKET_URL || undefined, { withCredentials: true, transports: ['websocket', 'polling'], autoConnect: true });
  }
  return socket;
}

export function closeSocket() {
  socket?.disconnect();
  socket = null;
}
