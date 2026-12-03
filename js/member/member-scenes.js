// BEAR CULTO LIVE · cenas do membro: somente leitura/sincronização local, nunca transmite.
import { state, setState } from '../core/state.js?v=7';
import { debounce } from '../core/utils.js?v=7';
import { safeRunAsync } from '../core/errors.js?v=7';
import { localGet, localSet } from '../db/local.js?v=7';
import { getVerse } from '../db/bible.js?v=7';
import { loadAll } from '../supabase/database.js?v=7';
import { obs } from '../scenes/obs-engine.js?v=7';

const LAST_KEY = 'latest';

function parseReference(reference) {
  const match = String(reference || '').trim().match(/^(.+?)\s+(\d{1,3})\s*:\s*(\d{1,3})$/);
  if (!match) return null;
  return { book: match[1].trim(), chapter: Number(match[2]), verse: Number(match[3]) };
}

export function initMemberScenes() {
  const refresh = debounce(async () => {
    const data = await safeRunAsync(() => loadAll(), null);
    if (data) await applyData(data);
  }, 350);

  async function applyVerse(service) {
    const current = obs.current();
    if (!current || current.tipo !== 'versiculo') return;
    const reference = String(service?.versiculo_ref || '').trim();
    if (!reference) return;
    const parsed = parseReference(reference);
    if (!parsed) return;
    const stored = await safeRunAsync(() => getVerse(parsed.book, parsed.chapter, parsed.verse), null);
    const verse = stored || { ...parsed, text: String(service?.versiculo_texto || '') };
    await obs.activate(current.id, { broadcast: false, verse });
  }

  async function syncScene() {
    await safeRunAsync(() => obs.sync(state.scenes), null);
    await applyVerse(state.service);
  }

  async function applyData(data) {
    if (!data) return;
    const patch = {};
    if (Array.isArray(data.cenas)) patch.scenes = data.cenas;
    if (Array.isArray(data.culto_estado)) patch.service = data.culto_estado[0] || null;
    if (Array.isArray(data.fila_palavra)) patch.queue = data.fila_palavra;
    if (Array.isArray(data.pedidos_oracao)) patch.prayers = data.pedidos_oracao;
    if (Object.keys(patch).length) setState(patch);
    await syncScene();
    await saveLast();
  }

  function handleRealtime(payload) {
    const table = payload?.table || payload?.tableName;
    if (table === 'cenas' || table === 'culto_estado') refresh();
  }

  async function restoreLast() {
    const saved = await safeRunAsync(() => localGet('lastState', LAST_KEY), null);
    if (!saved) return false;
    const patch = {};
    if (Array.isArray(saved.scenes)) patch.scenes = saved.scenes;
    if (saved.service) patch.service = saved.service;
    if (Object.keys(patch).length) setState(patch);
    await syncScene();
    return true;
  }

  async function saveLast() {
    await localSet('lastState', LAST_KEY, {
      scenes: state.scenes,
      service: state.service,
      scene: state.scene,
      savedAt: Date.now(),
    });
  }

  return { applyData, handleRealtime, restoreLast, saveLast };
}
