import { loadConfig } from '../core/config.js?v=7';

// Nunca usar innerHTML com dados vindos do usuário/Banco. Aqui tudo é textContent.
export function renderScene(scene, targetId = 'stage') {
  const stage = document.getElementById(targetId);
  if (!stage || !scene) return;
  const cfg = loadConfig();
  const c = scene.conteudo || {};
  stage.replaceChildren();

  const wrap = document.createElement('div');
  wrap.className = `scene scene--${scene.tipo || 'default'}`;
  const title = document.createElement('h2');
  title.className = 'scene__title';
  title.textContent = c.titulo || scene.nome || '';
  wrap.append(title);

  if (scene.tipo === 'versiculo') {
    const ref = document.createElement('p');
    ref.className = 'scene__ref';
    ref.textContent = c.referencia || '';
    const text = document.createElement('blockquote');
    text.className = 'scene__verse';
    text.textContent = c.texto || '';
    text.style.fontSize = `${Math.round(2.2 * (cfg.verseFontScale || 1))}rem`;
    wrap.append(ref, text);
  } else if (c.subtitulo) {
    const sub = document.createElement('p');
    sub.className = 'scene__subtitle';
    sub.textContent = c.subtitulo;
    wrap.append(sub);
  }

  stage.append(wrap);
  document.documentElement.style.setProperty('--scene-transition-ms', `${cfg.transitionMs || 400}ms`);
}
