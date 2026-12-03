export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);
export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
export const debounce = (fn, ms = 300) => {
  let timer;
  return (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), ms); };
};
export const throttle = (fn, ms = 300) => {
  let last = 0;
  return (...args) => { const now = Date.now(); if (now - last >= ms) { last = now; fn(...args); } };
};
export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
}
export function humanError(error) {
  const raw = String(error?.message || error || '');
  if (/ICE|SDP|WebRTC|connection failed/i.test(raw)) return 'Não conseguimos conectar ao culto. Verifique sua internet e tente novamente.';
  if (/permission|denied|NotAllowed/i.test(raw)) return 'Permissão não concedida. Verifique as permissões do navegador.';
  if (/network|fetch|offline|Failed to fetch/i.test(raw)) return 'Você está sem internet. Suas preferências foram salvas neste aparelho.';
  return 'Não foi possível concluir. Tente novamente.';
}
export function formatTime(date = new Date()) {
  return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}
