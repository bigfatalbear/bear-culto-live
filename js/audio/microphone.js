// Lista de dispositivos após permissão. Nomes ficam vazios até o usuário autorizar.
export async function listMicrophones() {
  if (!navigator.mediaDevices?.enumerateDevices) return [];
  try {
    const list = await navigator.mediaDevices.enumerateDevices();
    return list.filter((d) => d.kind === 'audioinput');
  } catch { return []; }
}

export async function requestMicrophoneAccess() {
  if (!navigator.mediaDevices?.getUserMedia) return false;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((track) => track.stop());
    return true;
  } catch { return false; }
}

export function watchDevices(onChange) {
  const md = navigator.mediaDevices;
  if (!md?.addEventListener) return () => {};
  md.addEventListener('devicechange', onChange);
  return () => md.removeEventListener('devicechange', onChange);
}
