import { useEffect, createContext, useContext, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { io, type Socket } from 'socket.io-client';
import type { ServerEvents } from '@queueflow/contracts';
import { api, isDemo } from '@/services/api';
const Connection = createContext(true);
export const useConnection = () => useContext(Connection);
export const useSnapshot = () => {
  const connected = useConnection();
  return useQuery({
    queryKey: ['snapshot'],
    queryFn: api.snapshot,
    refetchInterval: connected ? 60000 : 15000,
  });
};
export const useTicket = () => {
  const connected = useConnection();
  return useQuery({
    queryKey: ['ticket'],
    queryFn: api.currentTicket,
    refetchInterval: connected ? 60000 : 10000,
  });
};
export const useUser = () => useQuery({ queryKey: ['me'], queryFn: api.me, retry: false });
export function DataSync({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const { data: ticket } = useTicket();
  const { data: user } = useUser();
  const guest = user === null;
  const userId = user?.id;
  const ticketId = ticket?.id;
  const ticketServiceId = ticket?.serviceId;
  const [connected, setConnected] = useState(isDemo);
  useEffect(() => {
    const invalidate = () => {
      void client.invalidateQueries({ queryKey: ['snapshot'] });
      void client.invalidateQueries({ queryKey: ['ticket'] });
      void client.invalidateQueries({ queryKey: ['history'] });
    };
    if (isDemo) {
      window.addEventListener('storage', invalidate);
      window.addEventListener('qf:update', invalidate);
      return () => {
        window.removeEventListener('storage', invalidate);
        window.removeEventListener('qf:update', invalidate);
      };
    }
    const socket: Socket<ServerEvents> = io(import.meta.env.VITE_SOCKET_URL || undefined, {
      withCredentials: true,
      auth: { queueView: true },
    });
    socket.on('connect', () => {
      setConnected(true);
      invalidate();
    });
    socket.on('disconnect', () => setConnected(false));
    const offline = () => setConnected(false);
    const online = () => {
      setConnected(socket.connected);
      socket.connect();
      invalidate();
    };
    window.addEventListener('offline', offline);
    window.addEventListener('online', online);
    const revisions = new Set<string>();
    let refreshTimer: ReturnType<typeof setTimeout> | undefined;
    let refreshPrivate = false;
    socket.on('queue:updated', (event) => {
      if (revisions.has(event.revision)) return;
      revisions.add(event.revision);
      if (revisions.size > 500) revisions.delete(revisions.values().next().value!);
      refreshPrivate ||= event.serviceId === ticketServiceId;
      // Bound burst amplification while keeping reconnect recovery immediate.
      if (refreshTimer) return;
      refreshTimer = setTimeout(() => {
        refreshTimer = undefined;
        void client.invalidateQueries({ queryKey: ['snapshot'] });
        if (refreshPrivate) void client.invalidateQueries({ queryKey: ['ticket'] });
        if (userId) void client.invalidateQueries({ queryKey: ['history'] });
        refreshPrivate = false;
      }, 200);
    });
    socket.on('queue:view', (event) => {
      if (guest && event.snapshot) {
        void client.cancelQueries({ queryKey: ['snapshot'] });
        client.setQueryData(['snapshot'], event.snapshot);
      } else {
        void client.invalidateQueries({ queryKey: ['snapshot'] });
      }
      if (ticketServiceId && event.serviceIds.includes(ticketServiceId))
        void client.invalidateQueries({ queryKey: ['ticket'] });
      if (userId) void client.invalidateQueries({ queryKey: ['history'] });
    });
    return () => {
      clearTimeout(refreshTimer);
      window.removeEventListener('offline', offline);
      window.removeEventListener('online', online);
      socket.disconnect();
    };
  }, [client, guest, ticketId, ticketServiceId, userId]);
  return <Connection.Provider value={connected}>{children}</Connection.Provider>;
}
