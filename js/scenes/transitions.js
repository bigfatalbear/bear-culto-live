const VALID = new Set(['FADE', 'SLIDE_LEFT', 'SLIDE_RIGHT', 'SLIDE_UP', 'SLIDE_DOWN', 'ZOOM', 'NONE']);

export function animateScene(name = 'FADE', targetId = 'stage') {
  const stage = document.getElementById(targetId);
  if (!stage) return;
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const kind = reduced || !VALID.has(name) ? 'NONE' : name;
  stage.classList.remove('t-FADE', 't-SLIDE_LEFT', 't-SLIDE_RIGHT', 't-SLIDE_UP', 't-SLIDE_DOWN', 't-ZOOM', 't-NONE');
  void stage.offsetWidth;
  stage.classList.add(`t-${kind}`);
}
