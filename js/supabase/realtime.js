// Realtime com UMA única conexão por aparelho (importante para o limite de 200 conexões do plano Free).
// Reconexão exponencial: 1,2,4,8,16,30s e recuperação de estado pelo chamador.
import { getSupabase } from './client.js?v=7';
import { logger } from '../core/logger.js?v=7';
import { setState } from '../core/state.js?v=7';

const DELAYS = [1000, 2000, 4000, 8000, 16000, 30000];
const TABLES = ['culto_estado', 'cenas', 'fila_palavra', 'pedidos_oracao', 'eventos_culto', 'participantes'];
const handlers = new Map(TABLES.map((table) => [table, new Set()]));

let channel = null;
let client = null;
let attempt = 0;
let timer = null;
let stopped = false;
let connecting = false;

function dispatch(payload) {
  const table = payload?.table || payload?.tableName;
  if (!table) return;
  attempt = 0;
  setState({ app: 'CONNECTED', lastSyncAt: Date.now() });
  handlers.get(table)?.forEach((fn) => fn(payload));
}

function scheduleReconnect(status) {
  if (stopped) return;
  const delay = DELAYS[Math.min(attempt, DELAYS.length - 1)];
  attempt += 1;
  logger.warn(`Realtime ${status}; reconectando em ${delay}ms`);
  setState({ app: 'RECONNECTING' });
  clearTimeout(timer);
  timer = setTimeout(() => { channel = null; connect(); }, delay);
}

async function connect() {
  if (channel || connecting || stopped) return;
  connecting = true;
  try {
    client = client || await getSupabase();
    if (!client) return;
    setState({ app: attempt === 0 ? 'CONNECTING' : 'RECONNECTING' });
    channel = client.channel('bcl:service');
    TABLES.forEach((table) => channel.on('postgres_changes', { event: '*', schema: 'public', table }, dispatch));
    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        attempt = 0;
        setState({ app: 'CONNECTED', lastSyncAt: Date.now() });
      } else if (['CHANNEL_ERROR', 'TIMED_OUT', 'CLOSED'].includes(status)) {
        scheduleReconnect(status);
      }
    });
  } finally {
    connecting = false;
  }
}

export async function watchTable(table, onChange) {
  if (!handlers.has(table)) handlers.set(table, new Set());
  handlers.get(table).add(onChange);
  await connect();
  return () => {
    handlers.get(table)?.delete(onChange);
  };
}

export function stopAll() {
  stopped = true;
  clearTimeout(timer);
  if (client && channel) client.removeChannel(channel);
  channel = null;
  handlers.forEach((set) => set.clear());
}
