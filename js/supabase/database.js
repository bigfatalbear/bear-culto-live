// Acesso a dados do culto. Servidor é fonte de verdade; updated_at evita estado antigo.
import { getSupabase } from './client.js?v=7';
import { logger } from '../core/logger.js?v=7';
import { TENANT } from '../core/config.js?v=7';

const TENANT_TABLES = new Set(['culto_estado', 'cenas']);
const CULTO_TABLES = new Set(['participantes', 'fila_palavra', 'pedidos_oracao', 'eventos_culto']);

function withTenant(table, row) {
  const next = { ...row };
  if (TENANT_TABLES.has(table)) next.igreja_id = row.igreja_id || TENANT.igrejaId;
  if (['culto_estado'].includes(table)) next.culto_id = row.culto_id || TENANT.cultoId;
  if (CULTO_TABLES.has(table)) next.culto_id = row.culto_id || TENANT.cultoId;
  return next;
}

export async function loadAll() {
  const client = await getSupabase();
  if (!client) return null;
  const tables = ['culto_estado', 'cenas', 'fila_palavra', 'pedidos_oracao', 'eventos_culto'];
  const result = {};
  await Promise.all(tables.map(async (table) => {
    const { data, error } = await client.from(table).select('*').order('created_at', { ascending: true });
    if (error) logger.warn(`Falha ao ler ${table}`, error);
    result[table] = (data || []).map((row) => {
      if (table !== 'cenas') return row;
      return { ...row, id: row.codigo || row.id, conteudo: row.conteudo || {} };
    });
  }));
  return result;
}

export async function getServiceState() {
  const client = await getSupabase();
  if (!client) return null;
  const { data } = await client.from('culto_estado').select('*').order('updated_at', { ascending: false }).limit(1).maybeSingle();
  return data || null;
}

export async function upsert(table, row) {
  const client = await getSupabase();
  if (!client) return null;
  const { data, error } = await client.from(table).upsert(withTenant(table, row), { onConflict: 'id' }).select().maybeSingle();
  if (error) { logger.warn(`Falha ao salvar ${table}`, error); return null; }
  return data;
}

export async function insert(table, row) {
  const client = await getSupabase();
  if (!client) return null;
  const { data, error } = await client.from(table).insert(withTenant(table, row)).select().maybeSingle();
  if (error) { logger.warn(`Falha ao inserir em ${table}`, error); return null; }
  return data;
}

export async function update(table, id, patch) {
  const client = await getSupabase();
  if (!client) return null;
  const { data, error } = await client.from(table).update(patch).eq('id', id).select().maybeSingle();
  if (error) { logger.warn(`Falha ao atualizar ${table}`, error); return null; }
  return data;
}

export async function logEvent(type, extra = {}) {
  const client = await getSupabase();
  if (!client) return;
  const { error } = await client.from('eventos_culto').insert(withTenant('eventos_culto', { tipo: type, meta: extra }));
  if (error) logger.warn('Falha ao registrar evento', error);
}

// Primeiro usuário a abrir a mesa do pastor recebe o papel (somente se não houver pastor).
export async function claimPastorRole() {
  const client = await getSupabase();
  if (!client) return false;
  const { data, error } = await client.rpc('reivindicar_pastor');
  if (error) { logger.warn('Não foi possível reivindicar papel de pastor', error); return false; }
  return Boolean(data);
}

export async function registerParticipant(nome, identidade) {
  return insert('participantes', { nome, identidade_livekit: identidade, conectado: true, microfone_habilitado: false });
}

export async function requestWord(participanteId, nome, tipo) {
  return insert('fila_palavra', { participante_id: participanteId, membro_nome: nome, tipo_participacao: tipo, status: 'aguardando' });
}

export async function sendPrayer(nome, mensagem) {
  return insert('pedidos_oracao', { membro_nome: nome, mensagem: mensagem.slice(0, 500) });
}
