export function startOfflineMonitor(onChange) {
  const update = () => onChange?.(navigator.onLine);
  window.addEventListener('online', update);
  window.addEventListener('offline', update);
  update();
  return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update); };
}
