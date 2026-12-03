// BEAR CULTO LIVE · Command Center — camada de operação sobre a arquitetura existente.
// Não substitui app-pastor.js: apenas lê o estado central e adiciona preview/program,
// health, relógio, modais, hotkeys e modos de operação.
import { state, subscribe } from '../core/state.js?v=7';
import { loadConfig, saveConfig } from '../core/config.js?v=7';
import { obs } from '../scenes/obs-engine.js?v=7';
import { animateScene } from '../scenes/transitions.js?v=7';

const $ = (id) => document.getElementById(id);
const PREF_KEY = 'bcl.pastor.ui.v1';
let previewId = null;
let serviceStartedAt = null;

function loadPrefs() {
  try { return JSON.parse(localStorage.getItem(PREF_KEY) || '{}'); } catch { return {}; }
}
function savePrefs(patch) {
  const next = { ...loadPrefs(), ...patch };
  localStorage.setItem(PREF_KEY, JSON.stringify(next));
  return next;
}

/* ---------- Modal reutilizável ---------- */
export function openModal({ title, message, confirmLabel, cancelLabel = 'CANCELAR', onConfirm, danger = false }) {
  const root = $('modal-root');
  if (!root) return;
  root.replaceChildren();
  const overlay = document.createElement('div');
  overlay.className = 'cc-overlay';
  const modal = document.createElement('div');
  modal.className = 'cc-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  const h = document.createElement('h2');
  h.textContent = title;
  const p = document.createElement('p');
  p.textContent = message;
  const row = document.createElement('div');
  row.className = 'cc-row';
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.className = 'cc-btn';
  cancel.textContent = cancelLabel;
  const confirm = document.createElement('button');
  confirm.type = 'button';
  confirm.className = `cc-btn ${danger ? 'cc-btn--danger' : 'cc-btn--primary'}`;
  confirm.textContent = confirmLabel;
  const close = () => { root.replaceChildren(); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  cancel.onclick = close;
  confirm.onclick = () => { close(); onConfirm?.(); };
  overlay.onclick = (e) => { if (e.target === overlay) close(); };
  row.append(cancel, confirm);
  modal.append(h, p, row);
  overlay.append(modal);
  root.append(overlay);
  document.addEventListener('keydown', onKey);
  confirm.focus();
}

export function confirmModal(title, message, confirmLabel, danger = true) {
  return new Promise((resolve) => {
    openModal({
      title, message, confirmLabel, danger,
      onConfirm: () => resolve(true),
      cancelLabel: 'CANCELAR',
    });
    // Clique em cancelar/fora resolve false via listener único abaixo.
    const root = $('modal-root');
    const cancelBtn = root?.querySelector('.cc-modal .cc-btn:not(.cc-btn--danger):not(.cc-btn--primary)');
    if (cancelBtn) {
      const prev = cancelBtn.onclick;
      cancelBtn.onclick = () => { resolve(false); prev?.(); };
    }
    const overlay = root?.querySelector('.cc-overlay');
    if (overlay) {
      const prev = overlay.onclick;
      overlay.onclick = (e) => { if (e.target === overlay) resolve(false); prev?.(e); };
    }
    const onEsc = (e) => {
      if (e.key !== 'Escape') return;
      resolve(false);
      document.removeEventListener('keydown', onEsc);
    };
    document.addEventListener('keydown', onEsc);
  });
}

/* ---------- Relógio e tempo de culto ---------- */
function startClock() {
  const clock = $('cc-clock');
  const elapsed = $('service-elapsed');
  const tick = () => {
    const now = new Date();
    if (clock) clock.textContent = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    if (elapsed) {
      if (state.app === 'LIVE') {
        if (!serviceStartedAt) serviceStartedAt = Date.now();
        const s = Math.floor((Date.now() - serviceStartedAt) / 1000);
        const hh = String(Math.floor(s / 3600)).padStart(2, '0');
        const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
        const ss = String(s % 60).padStart(2, '0');
        elapsed.textContent = `${hh}:${mm}:${ss}`;
      } else {
        serviceStartedAt = null;
        elapsed.textContent = '00:00:00';
      }
    }
  };
  tick();
  setInterval(tick, 1000); // intervalo único
}

/* ---------- Indicadores de saúde ---------- */
function setDot(id, tone) {
  const el = $(id);
  if (!el) return;
  el.className = `cc-dot${tone ? ` cc-dot--${tone}` : ''}`;
}
function renderHealth() {
  const app = state.app;
  const online = state.online;
  const live = Boolean(state.service?.ao_vivo) && app !== 'ENDED';
  const connection = !online ? 'offline' : app === 'RECONNECTING' || app === 'CONNECTING' ? 'connecting' : app === 'ERROR' ? 'error' : app === 'LIVE' || app === 'CONNECTED' ? 'connected' : 'offline';
  const connectionText = { offline: 'Offline', connecting: 'Conectando…', connected: 'Conectado', error: 'Erro de conexão' }[connection];
  $('health-connection') && ($('health-connection').textContent = connectionText);
  setDot('dot-connection', connection === 'connected' ? 'ok' : connection === 'error' ? 'bad' : connection === 'connecting' ? 'warn' : null);

  const serviceText = live ? 'Em andamento' : app === 'ENDED' ? 'Finalizado' : app === 'ERROR' ? 'Atenção necessária' : 'Não iniciado';
  $('health-service') && ($('health-service').textContent = serviceText);
  setDot('dot-service', live ? 'ok' : app === 'ENDED' ? null : app === 'ERROR' ? 'bad' : 'warn');

  const micActive = state.mic === 'ACTIVE';
  $('health-mic') && ($('health-mic').textContent = micActive ? 'Ativo · no ar' : state.mic === 'REQUESTING' ? 'Ativando…' : 'Desligado');
  setDot('dot-mic', micActive ? 'ok' : state.mic === 'ERROR' || state.mic === 'BLOCKED' ? 'bad' : null);

  $('health-sync') && ($('health-sync').textContent = state.lastSyncAt ? 'Sincronizado' : 'Aguardando…');
  setDot('dot-sync', state.lastSyncAt ? 'ok' : 'warn');

  const level = $('vu-level')?.textContent || 'SEM SINAL';
  $('health-audio') && ($('health-audio').textContent = level === 'SEM SINAL' ? 'Sem sinal' : level);
  setDot('dot-audio', level === 'CLIPPING' ? 'bad' : level === 'ALTO' ? 'warn' : level === 'NORMAL' || level === 'BAIXO' ? 'ok' : null);

  $('status-qualidade') && ($('status-qualidade').textContent = !online ? 'Sem conexão' : live ? 'Estável' : 'Aguardando');
  $('status-ouvintes') && ($('status-ouvintes').textContent = String(state.listeners || 0));
  $('queue-count') && ($('queue-count').textContent = String((state.queue || []).filter((q) => q.status === 'aguardando').length));
  $('prayer-count') && ($('prayer-count').textContent = `${(state.prayers || []).filter((p) => !p.lido).length} pendentes`);
  $('status-detalhe') && ($('status-detalhe').textContent = !online
    ? '⚪ OFFLINE — alguns recursos de sincronização estão indisponíveis. As preferências locais continuam funcionando.'
    : app === 'ERROR' ? '🔴 Erro de conexão — tentando restabelecer.' : `${loadConfig().churchName} · operação normal`);
}

/* ---------- Preview / Program ---------- */
function renderPreview() {
  const box = $('scene-preview');
  if (!box) return;
  const scene = obs.scenes().find((s) => s.id === previewId);
  box.replaceChildren();
  if (!scene) {
    const empty = document.createElement('span');
    empty.className = 'cc-item__meta';
    empty.textContent = 'Selecione uma cena abaixo';
    box.append(empty);
    return;
  }
  const tag = document.createElement('div');
  tag.className = 'cc-scene__tag';
  tag.textContent = 'PRÉVIA';
  const title = document.createElement('div');
  title.className = 'cc-stage__title';
  title.textContent = scene.nome;
  const sub = document.createElement('div');
  sub.className = 'cc-item__meta';
  sub.textContent = String(scene.conteudo?.titulo || '');
  box.append(tag, title, sub);
  const take = $('btn-take');
  if (take) take.disabled = false;
}

function markPreviewCards() {
  document.querySelectorAll('#scene-buttons .cc-scene').forEach((btn) => {
    btn.classList.toggle('cc-scene--preview', btn.dataset.sceneId === previewId);
  });
}

async function selectScene(id) {
  previewId = id;
  renderPreview();
  markPreviewCards();
}

async function takeScene() {
  if (!previewId) return;
  const scene = obs.scenes().find((s) => s.id === previewId);
  await obs.activate(previewId, { broadcast: true });
  animateScene(scene?.transicao || 'FADE');
  document.querySelectorAll('#scene-buttons .cc-scene').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.sceneId === previewId));
  });
}

/* ---------- Transição (camada visual + preferência) ---------- */
function bindTransition() {
  const badge = $('transition-badge');
  const update = () => {
    const kind = $('transition-kind')?.value || 'FADE';
    const ms = Number($('transition-duration')?.value || 300);
    saveConfig({ transitionMs: ms, transitionKind: kind });
    if (badge) badge.textContent = `${kind} · ${ms}ms`;
  };
  $('transition-kind')?.addEventListener('change', update);
  $('transition-duration')?.addEventListener('change', update);
  const c = loadConfig();
  if ($('transition-kind')) $('transition-kind').value = c.transitionKind || 'FADE';
  if ($('transition-duration')) $('transition-duration').value = String(c.transitionMs || 300);
  update();
}

/* ---------- Modos ---------- */
function applyModes() {
  const p = loadPrefs();
  document.body.classList.toggle('cc-service', Boolean(p.serviceMode));
  document.body.classList.toggle('cc-compact', Boolean(p.compact));
  document.body.classList.toggle('cc-contrast', Boolean(p.contrast));
  document.body.classList.toggle('cc-reduce-motion', Boolean(p.reduceMotion));
  $('btn-service-mode')?.setAttribute('aria-pressed', String(Boolean(p.serviceMode)));
  $('btn-compact')?.setAttribute('aria-pressed', String(Boolean(p.compact)));
  if ($('btn-contrast')) $('btn-contrast').checked = Boolean(p.contrast);
  if ($('btn-reduce-motion')) $('btn-reduce-motion').checked = Boolean(p.reduceMotion);
}

function bindModes() {
  $('btn-service-mode')?.addEventListener('click', () => { savePrefs({ serviceMode: !loadPrefs().serviceMode }); applyModes(); });
  $('btn-compact')?.addEventListener('click', () => { savePrefs({ compact: !loadPrefs().compact }); applyModes(); });
  $('btn-contrast')?.addEventListener('change', (e) => { savePrefs({ contrast: e.target.checked }); applyModes(); });
  $('btn-reduce-motion')?.addEventListener('change', (e) => { savePrefs({ reduceMotion: e.target.checked }); applyModes(); });
  $('btn-wake')?.addEventListener('click', (e) => {
    const on = e.currentTarget.getAttribute('aria-pressed') === 'true';
    if ($('wake-status')) $('wake-status').textContent = on ? '⚪ Tela pode desligar normalmente' : '🟢 Tela protegida contra suspensão';
  });
}

/* ---------- Atalhos ---------- */
function bindHotkeys() {
  document.addEventListener('keydown', (event) => {
    const tag = document.activeElement?.tagName;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;
    if (event.key === 'Escape') { $('modal-root')?.replaceChildren(); return; }
    if (event.key.toLowerCase() === 'm') { $('btn-mic')?.click(); return; }
    if (event.code === 'Space') { event.preventDefault(); takeScene(); return; }
    const index = { F1: 0, F2: 1, F3: 2, F4: 3 }[event.key];
    if (index !== undefined) {
      event.preventDefault();
      const scene = obs.scenes()[index];
      if (scene) selectScene(scene.id);
    }
  });
  $('btn-shortcuts')?.addEventListener('click', () => openModal({
    title: 'Atalhos de teclado',
    message: 'F1 PREGAÇÃO · F2 BÍBLIA · F3 ORAÇÃO · F4 LOUVOR · M microfone · ESPAÇO colocar no ar · ESC cancelar.',
    confirmLabel: 'ENTENDI', cancelLabel: 'FECHAR', onConfirm: () => {},
  }));
  $('btn-settings')?.addEventListener('click', () => {
    openModal({ title: 'Configurações', message: 'Abra admin.html para ajustar igreja, áudio, Bíblia e aparência. Nenhum segredo é armazenado neste navegador.', confirmLabel: 'ABRIR ADMIN', cancelLabel: 'FECHAR', onConfirm: () => { location.href = './admin.html'; } });
  });
}

/* ---------- Microinterações ---------- */
function bindCategoryCounts() {
  const amen = $('amen-count');
  if (!amen) return;
  let last = amen.textContent;
  new MutationObserver(() => {
    if (amen.textContent !== last) {
      last = amen.textContent;
      amen.classList.add('cc-pulse');
      setTimeout(() => amen.classList.remove('cc-pulse'), 700);
    }
  }).observe(amen, { childList: true, characterData: true, subtree: true });
}

/* ---------- Init ---------- */
function initScenes() {
  const container = $('scene-buttons');
  if (!container) return;
  // Captura: o clique seleciona para prévia; "COLOCAR NO AR" confirma.
  container.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-scene-id]');
    if (!btn) return;
    event.stopImmediatePropagation();
    void selectScene(btn.dataset.sceneId);
  }, true);
  // Adapta os botões criados pelo módulo de cenas existente.
  const observer = new MutationObserver(() => markPreviewCards());
  observer.observe(container, { childList: true, subtree: true });
}

subscribe(renderHealth);
startClock();
bindTransition();
bindModes();
bindHotkeys();
bindCategoryCounts();
applyModes();
initScenes();
renderHealth();
