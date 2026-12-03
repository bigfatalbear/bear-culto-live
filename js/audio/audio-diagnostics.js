export function diagnoseAudio() {
  const items = [
    { label: 'Navegador', ok: typeof navigator !== 'undefined' },
    { label: 'HTTPS', ok: location.protocol === 'https:' || location.hostname === 'localhost', level: location.protocol === 'https:' ? 'ok' : 'warning' },
    { label: 'WebRTC', ok: Boolean(window.RTCPeerConnection) },
    { label: 'Web Audio', ok: Boolean(window.AudioContext || window.webkitAudioContext) },
    { label: 'Microfone', ok: Boolean(navigator.mediaDevices?.getUserMedia) },
    { label: 'Alto-falante', ok: Boolean(window.AudioContext || window.webkitAudioContext) },
    { label: 'Wake Lock', ok: Boolean(navigator.wakeLock), level: navigator.wakeLock ? 'ok' : 'warning' },
    { label: 'Vibration', ok: Boolean(navigator.vibrate), level: navigator.vibrate ? 'ok' : 'warning' },
    { label: 'IndexedDB', ok: Boolean(window.indexedDB) },
    { label: 'Service Worker', ok: 'serviceWorker' in navigator },
  ];
  return items.map((item) => ({ ...item, level: item.level || (item.ok ? 'ok' : 'error') }));
}
