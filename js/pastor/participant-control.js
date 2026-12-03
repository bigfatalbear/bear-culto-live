// Controle de participantes, fila de palavra e pedidos de oração.
import { update, logEvent } from '../supabase/database.js?v=7';
import { publishMicrophone } from '../audio/audio-webrtc.js?v=7';
import { throttle } from '../core/utils.js?v=7';
import { safeRunAsync } from '../core/errors.js?v=7';

export function initParticipantControl({ toast, onMicChange } = {}) {
  let queue = [];
  let prayers = [];
  let onAirId = null;

  function renderQueue(list, { onGrant, onReturn } = {}) {
    queue = Array.isArray(list) ? list : [];
    const root = document.getElementById('queue-list');
    const empty = document.getElementById('queue-empty');
    if (!root) return;
    root.replaceChildren();
    const waiting = queue.filter((item) => item.status === 'aguardando');
    const onAir = queue.find((item) => item.status === 'no_ar');
    const visible = [...waiting, ...(onAir ? [onAir] : [])];
    if (empty) empty.hidden = visible.length > 0;

    visible.forEach((item) => {
      const li = document.createElement('li');
      li.className = 'list__item queue-item';
      const name = document.createElement('strong');
      name.textContent = String(item.membro_nome || 'Participante');
      const tipo = document.createElement('span');
      tipo.className = 'badge';
      tipo.textContent = String(item.tipo_participacao || 'palavra');
      const status = document.createElement('p');
      status.textContent = item.status === 'no_ar' ? 'NO AR' : 'AGUARDANDO';
      li.append(name, tipo, status);

      const btn = document.createElement('button');
      btn.className = 'btn';
      btn.type = 'button';
      if (item.status === 'aguardando') {
        btn.textContent = '🎙️ PASSAR A PALAVRA';
        btn.onclick = () => onGrant?.(item);
      } else {
        btn.textContent = '🔙 VOLTAR A PALAVRA PARA MIM';
        btn.onclick = () => onReturn?.(item);
      }
      li.append(btn);
      root.append(li);
    });
  }

  async function grant(item) {
    if (!item?.id) return;
    await safeRunAsync(() => update('fila_palavra', item.id, { status: 'no_ar', updated_at: new Date().toISOString() }), null);
    await safeRunAsync(() => publishMicrophone(false), false);
    onAirId = item.id;
    onMicChange?.(false);
    await logEvent('PALAVRA_LIBERADA', { participante: item.membro_nome });
    toast?.(`A palavra foi passada para ${item.membro_nome}.`, 'success');
  }

  const returnWord = throttle(async (item) => {
    const target = item?.id || onAirId;
    if (!target) return;
    await safeRunAsync(() => update('fila_palavra', target, { status: 'concluido', updated_at: new Date().toISOString() }), null);
    onAirId = null;
    onMicChange?.(true);
    await logEvent('PALAVRA_ENCERRADA');
    toast?.('A palavra voltou para você.', 'success');
  }, 800);

  function renderPrayers(list, showRead = false) {
    prayers = Array.isArray(list) ? list : [];
    const root = document.getElementById('prayer-list');
    const empty = document.getElementById('prayer-empty');
    if (!root) return;
    root.replaceChildren();
    const visible = prayers.filter((p) => showRead || !p.lido);
    if (empty) empty.hidden = visible.length > 0;
    visible.forEach((item) => {
      const li = document.createElement('li');
      li.className = 'list__item prayer-card';
      const name = document.createElement('strong');
      name.textContent = String(item.membro_nome || 'Anônimo');
      const text = document.createElement('p');
      text.textContent = String(item.mensagem || '');
      li.append(name, text);
      const row = document.createElement('div');
      row.className = 'row';
      const read = document.createElement('button');
      read.className = 'btn';
      read.type = 'button';
      read.textContent = '✓ MARCAR COMO LIDO';
      read.onclick = async () => {
        await safeRunAsync(() => update('pedidos_oracao', item.id, { lido: true }), null);
        toast?.('Pedido marcado como lido.');
      };
      const archive = document.createElement('button');
      archive.className = 'btn';
      archive.type = 'button';
      archive.textContent = '🗄 ARQUIVAR';
      archive.onclick = async () => {
        await safeRunAsync(() => update('pedidos_oracao', item.id, { lido: true, arquivado: true }), null);
        toast?.('Pedido arquivado.');
      };
      row.append(read, archive);
      li.append(row);
      root.append(li);
    });
  }

  return { renderQueue, renderPrayers, grant, returnWord, getOnAir: () => onAirId };
}
