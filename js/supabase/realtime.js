// Realtime com reconexão exponencial (1,2,4,8,16,30s) e recuperação de estado.
import { getSupabase } from './client.js';
import { logger } from '../core/logger.js';
import { setState } from '../core/state.js';

const DELAYS = [1000, 2000, 4000, 8000, 16000, 30000];
const active = new Map();

export async function watchTable(table, onChange) {
  const client = await getSupabase();
  if (!client) return () => {};
  let attempt = 0;
  let stopped = false;
  let channel = null;
  let timer = null;

  const connect = () => {
    if (stopped) return;
    setState({ app: attempt === 0 ? 'CONNECTING' : 'RECONNECTING' });
    channel = client.channel(`bcl:${table}`)
      .on('postgres_changes', { event: '*', schema: 'public', table }, (payload) => {
        attempt = 0;
        setState({ app: 'CONNECTED', lastSyncAt: Date.now() });
        onChange(payload);
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          attempt = 0;
          setState({ app: 'CONNECTED', lastSyncAt: Date.now() });
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          if (stopped) return;
          const delay = DELAYS[Math.min(attempt, DELAYS.length - 1)];
          attempt += 1;
          logger.warn(`Realtime ${table} desconectado, tentando em ${delay}ms`);
          setState({ app: 'RECONNECTING' });
          clearTimeout(timer);
          timer = setTimeout(connect, delay);
        }
      });
  };

  connect();
  const stop = () => {
    stopped = true;
    clearTimeout(timer);
    if (channel) client.removeChannel(channel);
    active.delete(table);
  };
  active.set(table, stop);
  return stop;
}

export function stopAll() { [...active.values()].forEach((stop) => stop()); }
