// BEAR CULTO LIVE · mesa de controle do pastor.
import { boot, registerSW } from '../core/app.js?v=7';
import { loadConfig, saveConfig, TENANT } from '../core/config.js?v=7';
import { state, setState, subscribe } from '../core/state.js?v=7';
import { uid, clamp, formatTime } from '../core/utils.js?v=7';
import { safeRunAsync } from '../core/errors.js?v=7';
import { logger } from '../core/logger.js?v=7';
import { ensureSession } from '../supabase/client.js?v=7';
import { loadAll, upsert, update, logEvent, insert, claimPastorRole } from '../supabase/database.js?v=7';
import { watchTable } from '../supabase/realtime.js?v=7';
import { connect as livekitConnect } from '../audio/audio-webrtc.js?v=7';
import { obs } from '../scenes/obs-engine.js?v=7';
import { renderScene } from '../scenes/scene-renderer.js?v=7';
import { setupInstall } from '../pwa/install.js?v=7';
import { createWakeLock } from '../pwa/wake-lock.js?v=7';
import { initPastorAudio } from './pastor-audio.js?v=7';
import { initPastorScenes } from './pastor-scenes.js?v=7';
import { initParticipantControl } from './participant-control.js?v=7';
import { confirmModal } from './command-center.js?v=7';

const $ = (id) => document.getElementById(id);
const config = boot('Pastor');
registerSW();
setupInstall($('btn-install'));

let wakeLock = null;
let livekitConnected = false;
let micWasActiveBeforeWord = false;

function toast(text, kind = 'info') {
  const region = $('toast-region');
  if (!region) return;
  const el = document.createElement('div');
  el.className = `toast toast--${kind === 'success' ? 'ok' : kind === 'warning' ? 'warn' : kind === 'error' ? 'error' : ''}`;
  el.textContent = String(text);
  region.append(el);
  setTimeout(() => el.remove(), 4200);
}

const pastorAudio = initPastorAudio({
  onMessage: (m) => toast(m, 'warning'),
  onMeter: (value) => {
    const fill = $('vu-fill');
    const meter = $('vu-meter');
    if (!fill || !meter) return;
    if (!value) {
      fill.style.width = '0%';
      if ($('vu-level')) $('vu-level').textContent = 'SEM SINAL';
      if ($('vu-peak')) $('vu-peak').textContent = 'Pico 0%';
      if ($('vu-clipping')) $('vu-clipping').hidden = true;
      meter.setAttribute('aria-valuenow', '0');
      meter.setAttribute('aria-valuetext', 'SEM SINAL');
      return;
    }
    const percent = clamp(Math.round((value.db + 60) / 60 * 100), 0, 100);
    fill.style.width = `${percent}%`;
    fill.style.background = value.clipping ? '#ef4444' : value.level === 'ALTO' ? '#f59e0b' : '#22c55e';
    if ($('vu-level')) $('vu-level').textContent = value.level;
    if ($('vu-peak')) $('vu-peak').textContent = `Pico ${Math.round(value.peak * 100)}%`;
    if ($('vu-clipping')) $('vu-clipping').hidden = !value.clipping;
    meter.setAttribute('aria-valuenow', String(percent));
    meter.setAttribute('aria-valuetext', value.level);
  },
});

const scenes = initPastorScenes({ toast });
const participants = initParticipantControl({
  toast,
  onMicChange: async (shouldResume) => {
    if (!shouldResume) {
      micWasActiveBeforeWord = pastorAudio.isActive();
      await pastorAudio.stop();
    } else if (micWasActiveBeforeWord) {
      await pastorAudio.start($('mic-device')?.value || '');
      micWasActiveBeforeWord = false;
    }
  },
});

function renderStatus() {
  const labels = {
    OFFLINE: '⚫ SISTEMA DESCONECTADO', CONNECTING: '🟡 CONECTANDO AO CULTO...',
    CONNECTED: '🟢 SISTEMA ONLINE', LIVE: '🔴 VOCÊ ESTÁ AO VIVO',
    RECONNECTING: '🟡 RECONECTANDO...', ERROR: '🔴 FALHA DE CONEXÃO',
    ENDED: '⚫ CULTO ENCERRADO', PAUSED: '🟢 SISTEMA ONLINE', APP_LOADING: '🟡 PREPARANDO...',
  };
  const pill = $('status-estado');
  const effective = state.service?.ao_vivo && state.app !== 'ENDED' ? 'LIVE' : state.app;
  if (pill) {
    pill.textContent = labels[effective] || labels.OFFLINE;
    pill.className = `cc-chip ${effective === 'LIVE' ? 'cc-chip--live' : effective === 'CONNECTED' ? 'cc-chip--ok' : ''}`.trim();
  }
  if ($('status-detalhe')) $('status-detalhe').textContent = state.online ? `${config.churchName} · ${formatTime()}` : 'Sem internet — dados salvos neste aparelho';
  if ($('status-ouvintes')) $('status-ouvintes').textContent = String(state.listeners || 0);
  if ($('status-qualidade')) $('status-qualidade').textContent = !state.online ? 'Sem conexão' : state.app === 'LIVE' ? 'Estável' : 'Aguardando';
  if ($('status-sync')) $('status-sync').textContent = state.lastSyncAt ? formatTime(new Date(state.lastSyncAt)) : 'Aguardando…';
  const mic = $('status-microfone');
  if (mic) mic.textContent = pastorAudio.isActive() ? '🎙️ ATIVO' : '🔇 MUDO';
  const btn = $('btn-mic');
  if (btn) {
    btn.dataset.mode = pastorAudio.isActive() ? 'on' : 'off';
    btn.setAttribute('aria-pressed', String(pastorAudio.isActive()));
    if ($('btn-mic-label')) $('btn-mic-label').textContent = pastorAudio.isActive() ? 'DESLIGAR MICROFONE' : 'ATIVAR MICROFONE';
    if ($('btn-mic-icon')) $('btn-mic-icon').textContent = pastorAudio.isActive() ? '🔴' : '🎙️';
    if ($('btn-mic-state')) $('btn-mic-state').textContent = pastorAudio.isActive() ? 'NO AR · TRANSMITINDO' : 'DESLIGADO · SEM TRANSMISSÃO';
  }
  if ($('btn-new-culto')) $('btn-new-culto').hidden = state.app !== 'ENDED';
  if ($('church-name')) $('church-name').textContent = config.churchName || 'BEAR CULTO LIVE';
}
subscribe(renderStatus);

async function ensureLiveKit() {
  if (livekitConnected) return true;
  const identity = `pastor-${uid()}`;
  const result = await livekitConnect({ identity, name: 'Pastor', role: 'pastor' });
  livekitConnected = Boolean(result?.ok);
  if (!livekitConnected) toast(result?.reason || 'Transmissão não configurada. O microfone funcionará localmente.', 'warning');
  return livekitConnected;
}

async function toggleMic() {
  const err = $('mic-error');
  if (err) err.hidden = true;
  try {
    if (!pastorAudio.isActive()) await ensureLiveKit();
    await pastorAudio.toggle($('mic-device')?.value || '');
    toast(pastorAudio.isActive() ? 'Microfone ativado.' : 'Microfone mudo.', 'success');
    await logEvent(pastorAudio.isActive() ? 'MICROFONE_LIGADO' : 'MICROFONE_DESLIGADO');
  } catch (error) {
    if (err) { err.textContent = 'Não foi possível ativar o microfone. Verifique a permissão e tente novamente.'; err.hidden = false; }
    toast('Não foi possível ativar o microfone.', 'error');
    logger.warn('Microfone falhou', error);
  }
  renderStatus();
}

async function refreshDevices() {
  const list = await pastorAudio.refreshDevices();
  pastorAudio.populateSelect($('mic-device'), list || []);
}

async function applyData(data) {
  if (!data) return;
  const patch = { lastSyncAt: Date.now() };
  if (Array.isArray(data.cenas)) patch.scenes = data.cenas;
  const service = Array.isArray(data.culto_estado) ? data.culto_estado[0] : data.culto_estado;
  if (service) {
    patch.service = service;
    patch.listeners = Number(service.ouvintes_count) || 0;
    if (service.ao_vivo && state.app !== 'LIVE') patch.app = 'LIVE';
    if (!service.ao_vivo && state.app === 'LIVE') patch.app = 'CONNECTED';
  }
  if (Array.isArray(data.fila_palavra)) patch.queue = data.fila_palavra;
  if (Array.isArray(data.pedidos_oracao)) patch.prayers = data.pedidos_oracao;
  if (Array.isArray(data.eventos_culto)) patch.amens = data.eventos_culto.filter((e) => e.tipo === 'AMEM').length;
  setState(patch);
  await obs.sync(patch.scenes || state.scenes);
  if (state.scene) renderScene(state.scene);
  scenes.renderScenes();
  scenes.renderPreview();
  participants.renderQueue(state.queue, {
    onGrant: (item) => void participants.grant(item),
    onReturn: (item) => void participants.returnWord(item),
  });
  participants.renderPrayers(state.prayers, $('btn-prayer-show-read')?.getAttribute('aria-pressed') === 'true');
  if ($('amen-count')) $('amen-count').textContent = String(state.amens || 0);
}

async function loadAndRender() {
  const data = await safeRunAsync(() => loadAll(), null);
  await applyData(data);
}

async function startService() {
  setState({ app: 'CONNECTING' });
  await safeRunAsync(() => ensureSession(), null);
  await safeRunAsync(() => claimPastorRole(), false);
  const existing = await safeRunAsync(() => loadAll(), null);
  const service = Array.isArray(existing?.culto_estado) ? existing.culto_estado[0] : null;
  if (service?.ao_vivo) { await loadAndRender(); return; }
  const row = await upsert('culto_estado', {
    id: TENANT.estadoId,
    igreja_nome: config.churchName,
    titulo_culto: config.serviceTitle,
    cena_atual: 'SCENE_02',
    ao_vivo: true,
    ouvintes_count: 0,
    updated_at: new Date().toISOString(),
  });
  if (row) await logEvent('CULTO_INICIADO');
  await loadAndRender();
  toast('Culto iniciado.', 'success');
}

async function endService() {
  const ok = await confirmModal('ENCERRAR CULTO?', 'Isso finalizará o culto atual. Os dados permanecem no histórico.', 'ENCERRAR CULTO');
  if (!ok) return;
  if (!state.service?.id) return toast('Nenhum culto ativo.', 'warning');
  await safeRunAsync(() => update('culto_estado', state.service.id, { ao_vivo: false, updated_at: new Date().toISOString() }), null);
  await logEvent('CULTO_ENCERRADO');
  await pastorAudio.stop();
  setState({ app: 'ENDED' });
  toast('Culto encerrado.');
}

function changeFont(delta) {
  const next = clamp(Number(loadConfig().verseFontScale || 1) + delta, 0.8, 2);
  saveConfig({ verseFontScale: next });
  document.documentElement.style.setProperty('--font-scale', String(next));
  $('font-size-label').textContent = `${Math.round(next * 100)}%`;
}

$('btn-mic').addEventListener('click', () => void toggleMic());
$('btn-refresh-devices').addEventListener('click', () => void refreshDevices());
$('mic-volume').addEventListener('input', (e) => pastorAudio.setVolume(Number(e.target.value) / 100));
$('btn-test-tone').addEventListener('click', async () => {
  const ok = await pastorAudio.testTone();
  toast(ok ? 'Som de teste tocado.' : 'Não foi possível testar o som.', ok ? 'success' : 'error');
});
$('btn-wake').addEventListener('click', async (e) => {
  if (!wakeLock) wakeLock = createWakeLock((msg) => toast(msg, 'warning'));
  await wakeLock.acquire();
  e.currentTarget.setAttribute('aria-pressed', 'true');
});
$('font-up').addEventListener('click', () => changeFont(0.1));
$('font-down').addEventListener('click', () => changeFont(-0.1));
$('btn-prayer-show-read').addEventListener('click', (e) => {
  const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
  e.currentTarget.setAttribute('aria-pressed', String(on));
  participants.renderPrayers(state.prayers, on);
});
$('btn-end-service').addEventListener('click', () => void endService());
$('btn-new-culto').addEventListener('click', async () => {
  const ok = await confirmModal('INICIAR NOVO CULTO?', 'Isso limpará os indicadores do culto anterior.', 'INICIAR', false);
  if (ok) await startService();
});

(async () => {
  setState({ app: 'CONNECTING' });
  await safeRunAsync(() => ensureSession(), null);
  await loadAndRender();
  if (!state.service?.ao_vivo) await startService();
  ['culto_estado', 'cenas', 'fila_palavra', 'pedidos_oracao', 'eventos_culto'].forEach((table) => {
    watchTable(table, () => void loadAndRender());
  });
  await refreshDevices();
  $('font-size-label').textContent = `${Math.round((loadConfig().verseFontScale || 1) * 100)}%`;
  renderStatus();
})();
