// Cenas, prévia, versículos e favoritos na mesa do pastor.
import { obs } from '../scenes/obs-engine.js?v=7';
import { renderScene } from '../scenes/scene-renderer.js?v=7';
import { searchBible, listFavorites, addFavorite } from '../db/bible.js?v=7';
import { clamp, debounce } from '../core/utils.js?v=7';
import { safeRunAsync } from '../core/errors.js?v=7';
import { loadConfig, saveConfig } from '../core/config.js?v=7';

export function initPastorScenes({ toast } = {}) {
  let selectedVerse = null;
  let showFavorites = false;

  const sceneButtons = document.getElementById('scene-buttons');
  const preview = document.getElementById('scene-preview');
  const results = document.getElementById('verse-results');

  function renderScenes() {
    if (!sceneButtons) return;
    sceneButtons.replaceChildren();
    obs.scenes().forEach((scene) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cc-scene scene-btn';
      btn.dataset.sceneId = scene.id;
      const onAir = obs.current()?.id === scene.id;
      btn.setAttribute('aria-pressed', String(onAir));
      const tag = document.createElement('span');
      tag.className = 'cc-scene__tag';
      tag.textContent = onAir ? '● NO AR' : 'CENA';
      const label = document.createElement('span');
      label.textContent = scene.nome;
      btn.append(tag, label);
      // Fallback: se o Command Center não estiver ativo, mantém o comportamento original.
      btn.onclick = async () => {
        await obs.activate(scene.id, { broadcast: true });
        renderScenes();
        renderPreview();
        toast?.(`Cena ${scene.nome} no ar.`, 'success');
      };
      sceneButtons.append(btn);
    });
  }

  function renderPreview() {
    // No Command Center o prévio é gerenciado por command-center.js.
    if (!preview || document.getElementById('btn-take')) return;
    const scene = obs.current();
    preview.replaceChildren();
    if (!scene) { preview.textContent = 'Nenhuma cena no ar.'; return; }
    const h = document.createElement('h3');
    h.textContent = scene.nome;
    const p = document.createElement('p');
    p.textContent = String(scene.conteudo?.texto || scene.conteudo?.titulo || '');
    preview.append(h, p);
  }

  function setVerseFont(delta) {
    const next = clamp(Number(loadConfig().verseFontScale || 1) + delta, 0.8, 2.4);
    saveConfig({ verseFontScale: next });
    document.documentElement.style.setProperty('--font-scale', String(next));
    if (obs.current()?.tipo === 'versiculo') renderScene(obs.current());
  }

  async function renderVerseResults(query) {
    if (!results) return;
    const list = showFavorites
      ? await safeRunAsync(() => listFavorites(), [])
      : (query ? await safeRunAsync(() => searchBible(query), []) : []);
    results.replaceChildren();
    (list || []).slice(0, 30).forEach((verse) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn result-btn';
      btn.textContent = `${verse.book} ${verse.chapter}:${verse.verse} — ${String(verse.text).slice(0, 90)}`;
      btn.onclick = () => selectVerse(verse);
      results.append(btn);
    });
    if (!(list || []).length) {
      const p = document.createElement('p');
      p.className = 'empty';
      p.textContent = showFavorites ? 'Nenhum favorito salvo neste aparelho.' : 'Nenhum versículo encontrado. Importe uma Bíblia licenciada em Ajustes.';
      results.append(p);
    }
  }

  function selectVerse(verse) {
    selectedVerse = verse;
    const label = document.getElementById('verse-selected');
    if (label) label.textContent = `${verse.book} ${verse.chapter}:${verse.verse}`;
    const activate = document.getElementById('btn-verse-activate');
    const fav = document.getElementById('btn-verse-fav');
    if (activate) activate.disabled = false;
    if (fav) fav.disabled = false;
  }

  async function activateVerse() {
    if (!selectedVerse) return;
    const scene = obs.scenes().find((s) => s.tipo === 'versiculo') || obs.scenes()[2];
    if (!scene) return;
    await obs.activate(scene.id, { broadcast: true, verse: selectedVerse });
    renderScenes();
    renderPreview();
    toast?.('Versículo ativado no culto.', 'success');
  }

  async function saveFavorite() {
    if (!selectedVerse) return;
    await safeRunAsync(() => addFavorite(selectedVerse), null);
    toast?.('Versículo salvo nos favoritos.', 'success');
  }

  function toggleFullscreen() {
    const wrap = document.getElementById('stage-wrap') || document.getElementById('stage');
    if (!wrap) return;
    if (!document.fullscreenElement) wrap.requestFullscreen?.().catch(() => toast?.('Tela cheia não suportada.', 'warning'));
    else document.exitFullscreen?.();
  }

  function toggleContrast(button) {
    const on = document.body.classList.toggle('contraste-alto');
    button?.setAttribute('aria-pressed', String(on));
  }

  const debouncedSearch = debounce((q) => void renderVerseResults(q), 250);
  document.getElementById('verse-search')?.addEventListener('input', (e) => {
    showFavorites = false;
    debouncedSearch(e.target.value.trim());
  });
  document.getElementById('btn-verse-favorites')?.addEventListener('click', (e) => {
    showFavorites = !showFavorites;
    e.currentTarget.setAttribute('aria-pressed', String(showFavorites));
    void renderVerseResults('');
  });
  document.getElementById('btn-verse-font-up')?.addEventListener('click', () => setVerseFont(0.1));
  document.getElementById('btn-verse-font-down')?.addEventListener('click', () => setVerseFont(-0.1));
  document.getElementById('btn-verse-fav')?.addEventListener('click', () => void saveFavorite());
  document.getElementById('btn-verse-activate')?.addEventListener('click', () => void activateVerse());
  document.getElementById('btn-scene-fullscreen')?.addEventListener('click', toggleFullscreen);
  document.getElementById('btn-contrast')?.addEventListener('click', (e) => toggleContrast(e.currentTarget));

  return { renderScenes, renderPreview, renderVerseResults, activateVerse };
}
