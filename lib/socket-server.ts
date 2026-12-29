import type { Server } from "socket.io";
import type { Role } from "@/lib/permissions";

export interface SocketSession {
  userId: string;
  username: string;
  name: string;
  role: Role;
  companyId?: string | null;
  isAdmin?: boolean;
  impersonating?: boolean;
}

export const ADMIN_ROOM = "admins";

export function companyRoom(companyId: string): string {
  return `company:${companyId}`;
}

declare global {
  // eslint-disable-next-line no-var
  var __pedejaIO: Server | undefined;
}

export function setSocketServer(io: Server | undefined): void {
  globalThis.__pedejaIO = io;
}

export function getSocketServer(): Server | undefined {
  return globalThis.__pedejaIO;
}

export interface EmitRealtimeOptions {
  companyId?: string | null;
  adminActivity?: boolean;
}

export function emitAdminActivity(type: string, companyId?: string | null): void {
  const io = getSocketServer();
  if (!io) return;
  io.to(ADMIN_ROOM).emit("admin:activity", {
    type,
    companyId: companyId ?? null,
    at: new Date().toISOString(),
  });
}

export function emitRealtime(
  event: string,
  payload?: unknown,
  options: EmitRealtimeOptions = {},
): void {
  const io = getSocketServer();
  if (!io) {
    console.warn(`[realtime] Socket.IO indisponível ao emitir "${event}".`);
    return;
  }

  if (options.companyId) {
    io.to(companyRoom(options.companyId)).emit(event, payload);
  }
  if (options.adminActivity !== false) {
    emitAdminActivity(event, options.companyId);
  }
}

export function disconnectUser(userId: string): void {
  const io = getSocketServer();
  if (!io) return;

  for (const socket of io.sockets.sockets.values()) {
    const session = socket.data.session as SocketSession | undefined;
    if (session && !session.isAdmin && session.userId === userId) {
      socket.disconnect(true);
    }
  }
}

export function disconnectCompany(companyId: string): void {
  const io = getSocketServer();
  if (!io) return;
  io.in(companyRoom(companyId)).disconnectSockets(true);
}
