// BEAR CULTO LIVE · aplicativo do membro.
import { boot, registerSW } from '../core/app.js?v=7';
import { loadConfig, saveConfig } from '../core/config.js?v=7';
import { state, setState, subscribe } from '../core/state.js?v=7';
import { throttle, clamp } from '../core/utils.js?v=7';
import { safeRunAsync } from '../core/errors.js?v=7';
import { logger } from '../core/logger.js?v=7';
import { localGet, localSet } from '../db/local.js?v=7';
import { getMemberIdentity, getMemberName, initOnboarding } from './onboarding.js?v=7';
import { initMemberAudio } from './member-audio.js?v=7';
import { initMemberScenes } from './member-scenes.js?v=7';
import { ensureSession } from '../supabase/client.js?v=7';
import { insert, loadAll, requestWord, sendPrayer, logEvent } from '../supabase/database.js?v=7';
import { watchTable } from '../supabase/realtime.js?v=7';
import { setupInstall } from '../pwa/install.js?v=7';
import { createWakeLock } from '../pwa/wake-lock.js?v=7';
import { renderScene } from '../scenes/scene-renderer.js?v=7';

const $ = (id) => document.getElementById(id);
const config = boot('Membro');
registerSW();
setupInstall($('btn-install'));

let wakeLock = null;
let joining = false;
let myParticipantId = null;
let amenCount = 0;

function toast(text, kind = 'info') {
  const box = $('toasts');
  if (!box) return;
  const el = document.createElement('div');
  el.className = `toast toast--${kind}`;
  el.textContent = String(text);
  box.append(el);
  setTimeout(() => el.remove(), 4000);
}

function showError(message, retry) {
  $('error-message').textContent = message;
  $('error-banner').hidden = false;
  $('btn-retry').onclick = retry || (() => $('error-banner').hidden = true);
}

function clearError() { $('error-banner').hidden = true; }

const memberAudio = initMemberAudio({ onMessage: (m) => toast(m), onError: (m) => toast(m, 'error') });
const memberScenes = initMemberScenes();

function renderConnection() {
  const badge = $('connection-indicator');
  const live = $('live-badge');
  const map = {
    OFFLINE: '⚫ OFFLINE', CONNECTING: '🟡 CONECTANDO', CONNECTED: '🟢 ONLINE',
    LIVE: '🔴 AO VIVO', PAUSED: '🟢 ONLINE', RECONNECTING: '🟡 RECONECTANDO',
    ERROR: '🔴 ERRO', ENDED: '⚫ ENCERRADO', APP_LOADING: '🟡 PREPARANDO',
  };
  if (badge) badge.textContent = map[state.app] || '⚫ OFFLINE';
  if (live) live.hidden = !(state.app === 'LIVE' || state.service?.ao_vivo);
  if ($('listeners-count')) $('listeners-count').textContent = String(state.listeners || 0);
  if ($('church-name')) $('church-name').textContent = config.churchName || 'BEAR CULTO LIVE';
  if ($('service-title')) $('service-title').textContent = config.serviceTitle || 'Culto ao vivo';
}

subscribe(renderConnection);

async function ensureParticipant(name) {
  if (myParticipantId) return myParticipantId;
  const profile = await localGet('profile', 'member') || {};
  if (profile.participanteId) { myParticipantId = profile.participanteId; return myParticipantId; }
  const identity = await getMemberIdentity();
  const row = await insert('participantes', {
    nome: name, identidade_livekit: identity, conectado: true, microfone_habilitado: false,
  });
  if (row?.id) {
    myParticipantId = row.id;
    await localSet('profile', 'member', { ...profile, participanteId: row.id });
  }
  return myParticipantId;
}

async function join() {
  if (joining) return;
  joining = true;
  clearError();
  setState({ app: 'CONNECTING' });
  $('member-status').textContent = 'Conectando ao culto...';
  $('btn-join').disabled = true;
  try {
    const name = await getMemberName();
    if (!name) {
      $('onboarding').hidden = false;
      setState({ app: 'APP_LOADING' });
      toast('Digite seu nome para entrar.', 'warning');
      return;
    }
    await safeRunAsync(() => ensureSession(), null);
    const identity = await getMemberIdentity();
    await ensureParticipant(name);
    const result = await memberAudio.connectRoom({ identity, name, role: 'member' });
    if (!result) throw new Error('Não foi possível conectar ao culto.');
    const data = await loadAll();
    if (data) await memberScenes.applyData(data);
    if (state.scene) renderScene(state.scene);
    ['culto_estado', 'cenas', 'fila_palavra', 'pedidos_oracao'].forEach((table) => {
      watchTable(table, (payload) => {
        if (table === 'cenas' || table === 'culto_estado') memberScenes.handleRealtime(payload);
        if (table === 'fila_palavra') handleQueue(payload);
      });
    });
    if (!wakeLock) wakeLock = createWakeLock((msg) => toast(msg, 'warning'));
    await wakeLock.acquire();
    await memberAudio.resumeAudio();
    setState({ app: 'LIVE' });
    $('member-status').textContent = 'Você está ouvindo o culto.';
    $('btn-join').textContent = '✅ VOCÊ ESTÁ NO CULTO';
    toast('Você está ouvindo o culto.', 'success');
  } catch (error) {
    logger.warn('Entrada no culto falhou', error);
    setState({ app: 'ERROR' });
    $('member-status').textContent = 'Não foi possível entrar no culto.';
    showError('Não conseguimos conectar ao culto. Verifique sua internet e tente novamente.', join);
  } finally {
    joining = false;
    $('btn-join').disabled = false;
  }
}

async function handleQueue(payload) {
  const rows = payload?.new ? [payload.new] : [];
  const mine = rows.find((r) => r.participante_id === myParticipantId);
  if (!mine) {
    const data = await safeRunAsync(() => loadAll(), null);
    if (data?.fila_palavra) setState({ queue: data.fila_palavra });
    return;
  }
  if (mine.status === 'no_ar') {
    await memberAudio.publishMic(true);
    $('member-status').textContent = 'A palavra foi liberada para você. Fale agora.';
    toast('A palavra é sua. Pode falar.', 'success');
    if (navigator.vibrate) navigator.vibrate([120, 80, 120]);
  } else if (mine.status === 'concluido' || mine.status === 'cancelado') {
    await memberAudio.publishMic(false);
    $('member-status').textContent = 'Você está ouvindo o culto.';
    toast('A palavra voltou para o pastor.');
  }
}

async function askWord(tipo) {
  const name = await getMemberName();
  if (!name) return toast('Digite seu nome primeiro.', 'warning');
  const participantId = await ensureParticipant(name);
  if (!participantId) return toast('Não foi possível enviar seu pedido. Tente novamente.', 'error');
  const ok = await requestWord(participantId, name, tipo);
  if (!ok) return toast('Não foi possível enviar seu pedido. Tente novamente.', 'error');
  setState({ participant: 'WAITING' });
  $('member-status').textContent = 'Seu pedido foi enviado. Aguarde o pastor.';
  toast('Pedido enviado ao pastor.', 'success');
  if (navigator.vibrate) navigator.vibrate(60);
}

const sendAmen = throttle(async () => {
  amenCount += 1;
  $('amen-count').textContent = String(amenCount);
  await logEvent('AMEM', { quantidade: 1 });
}, 1000);

function openPrayer() {
  $('prayer-modal').hidden = false;
  $('prayer-name').value = '';
  $('prayer-name').focus();
}

async function submitPrayer(event) {
  event.preventDefault();
  const nome = $('prayer-name').value.trim().slice(0, 80);
  const mensagem = $('prayer-message').value.trim().slice(0, 500);
  if (!nome || !mensagem) return toast('Preencha nome e pedido.', 'warning');
  const ok = await sendPrayer(nome, mensagem);
  if (!ok) return toast('Não foi possível enviar. Tente novamente.', 'error');
  await logEvent('PEDIDO_ORACAO');
  $('prayer-modal').hidden = true;
  $('prayer-form').reset();
  toast('Pedido enviado ao pastor.', 'success');
}

function changeFont(delta) {
  const next = clamp(Number(loadConfig().verseFontScale || 1) + delta, 0.8, 2);
  saveConfig({ verseFontScale: next });
  document.documentElement.style.setProperty('--font-scale', String(next));
  $('font-size-label').textContent = `${Math.round(next * 100)}%`;
}

$('btn-join').addEventListener('click', join);
$('btn-pray-word').addEventListener('click', () => void askWord('orar'));
$('btn-sing-word').addEventListener('click', () => void askWord('cantar'));
$('btn-amen').addEventListener('click', () => void sendAmen());
$('btn-prayer').addEventListener('click', openPrayer);
$('btn-close-prayer').addEventListener('click', () => { $('prayer-modal').hidden = true; });
$('prayer-form').addEventListener('submit', submitPrayer);
$('volume-range').addEventListener('input', (e) => memberAudio.setVolume(Number(e.target.value) / 100));
$('font-up').addEventListener('click', () => changeFont(0.1));
$('font-down').addEventListener('click', () => changeFont(-0.1));
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && state.app === 'LIVE') memberAudio.resumeAudio();
});

const onboarding = initOnboarding({
  onMessage: (m) => toast(m),
  onComplete: async (name) => {
    $('culto').hidden = false;
    $('onboarding').hidden = true;
    $('member-status').textContent = `Olá, ${name}. Toque para ouvir o culto.`;
    await memberScenes.restoreLast();
    if (state.scene) renderScene(state.scene);
  },
});

(async () => {
  const complete = await onboarding.isComplete();
  if (complete) {
    $('culto').hidden = false;
    $('onboarding').hidden = true;
    await memberScenes.restoreLast();
    if (state.scene) renderScene(state.scene);
    const name = await getMemberName();
    $('member-status').textContent = `Olá, ${name}. Toque para ouvir o culto.`;
  } else {
    setState({ app: 'APP_LOADING' });
  }
  $('volume-range').value = String(Math.round(memberAudio.getVolume() * 100));
  $('font-size-label').textContent = `${Math.round((loadConfig().verseFontScale || 1) * 100)}%`;
  renderConnection();
})();
