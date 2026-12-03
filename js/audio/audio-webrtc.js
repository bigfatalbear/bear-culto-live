// LiveKit: identidade, permissão, token e sala ficam separados. Nunca gerar token privilegiado no navegador.
import { loadConfig } from '../core/config.js?v=7';
import { logger } from '../core/logger.js?v=7';

let room = null;
let LiveKitModule = null;

async function sdk() {
  if (LiveKitModule) return LiveKitModule;
  LiveKitModule = await import('https://esm.sh/livekit-client@2');
  return LiveKitModule;
}

export function isLiveKitConfigured() {
  const c = loadConfig();
  return Boolean(c.livekitUrl && c.livekitTokenEndpoint);
}

export async function connect({ identity, name, role = 'member' }) {
  const c = loadConfig();
  if (!isLiveKitConfigured()) return { ok: false, reason: 'LiveKit não configurado. Peça ao administrador para configurar URL e endpoint de token.' };
  try {
    const response = await fetch(c.livekitTokenEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identity, name, role, room: c.serviceTitle || 'culto' }),
    });
    if (!response.ok) throw new Error('Não foi possível obter acesso ao culto.');
    const { token } = await response.json();
    if (!token) throw new Error('Token ausente na resposta.');
    const { Room, RoomEvent } = await sdk();
    room = new Room({ adaptiveStream: true, dynacast: true });
    room.on(RoomEvent.Disconnected, () => { room = null; });
    await room.connect(c.livekitUrl, token);
    return { ok: true, room };
  } catch (error) {
    logger.warn('LiveKit connect falhou', error);
    room = null;
    return { ok: false, reason: 'Não conseguimos conectar ao culto. Verifique sua internet e tente novamente.' };
  }
}

export async function publishMicrophone(enabled = true) {
  if (!room) return false;
  try {
    await room.localParticipant.setMicrophoneEnabled(enabled);
    return true;
  } catch (error) {
    logger.warn('Falha no microfone LiveKit', error);
    return false;
  }
}

export async function disconnect() {
  if (!room) return;
  try { await room.disconnect(); } catch { /* ignore */ }
  room = null;
}

export function participantsCount() { return room ? room.participants.size + 1 : 0; }
