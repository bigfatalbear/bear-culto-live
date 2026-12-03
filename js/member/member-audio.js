// BEAR CULTO LIVE · áudio do membro: sala LiveKit, volume remoto e microfone sob aprovação.
import { clamp } from '../core/utils.js?v=7';
import { safeRun, safeRunAsync } from '../core/errors.js?v=7';
import { loadConfig, saveConfig } from '../core/config.js?v=7';
import { audio } from '../audio/audio-engine.js?v=7';
import {
  connect,
  publishMicrophone,
  disconnect,
  participantsCount,
  isLiveKitConfigured,
} from '../audio/audio-webrtc.js?v=7';
import { requestMicrophoneAccess } from '../audio/microphone.js?v=7';

export function initMemberAudio({ onMessage, onError } = {}) {
  let room = null;
  let volume = clamp(Number(loadConfig().defaultVolume ?? 0.8), 0, 1);

  function applyVolume() {
    safeRun(() => {
      audio.setVolume(volume);
      if (!room?.remoteParticipants?.forEach) return;
      room.remoteParticipants.forEach((participant) => {
        const tracks = participant.audioTracks?.values?.() || [];
        for (const track of tracks) {
          if (typeof track?.setVolume === 'function') track.setVolume(volume);
        }
      });
    });
  }

  function attachTrackEvents() {
    if (!room || typeof room.on !== 'function') return;
    room.on('trackSubscribed', (track) => {
      if (track?.kind === 'audio' && typeof track.setVolume === 'function') track.setVolume(volume);
    });
  }

  async function connectRoom({ identity, name, role = 'member' }) {
    if (!isLiveKitConfigured()) {
      throw new Error('A transmissão não está configurada. Peça ao administrador.');
    }
    const result = await connect({ identity, name, role });
    if (!result?.ok) {
      throw new Error(result?.reason || 'Não conseguimos conectar ao culto. Verifique sua internet e tente novamente.');
    }
    room = result.room || null;
    attachTrackEvents();
    applyVolume();
    return room;
  }

  async function resumeAudio() {
    await safeRunAsync(async () => {
      audio.ensureContext();
      const context = audio.context;
      if (context?.state === 'suspended') await context.resume();
      if (room && typeof room.startAudio === 'function') await room.startAudio();
    });
    applyVolume();
  }

  function setVolume(next) {
    volume = clamp(Number(next) || 0, 0, 1);
    saveConfig({ defaultVolume: volume });
    applyVolume();
    return volume;
  }

  async function testTone() {
    const ok = Boolean(await safeRunAsync(async () => {
      await audio.playTestTone(880, 500);
      return true;
    }, false));
    if (!ok) onError?.('Não foi possível testar o som neste aparelho.', testTone);
    return ok;
  }

  async function requestMic() {
    const ok = Boolean(await safeRunAsync(() => requestMicrophoneAccess(), false));
    if (!ok) onMessage?.('Permissão não concedida. Verifique as permissões do navegador.');
    return ok;
  }

  async function publishMic(enabled) {
    return Boolean(await safeRunAsync(() => publishMicrophone(enabled), false));
  }

  async function disconnectRoom() {
    await safeRunAsync(() => disconnect());
    room = null;
  }

  function participants() {
    return participantsCount() || 0;
  }

  return {
    connectRoom,
    resumeAudio,
    setVolume,
    getVolume: () => volume,
    testTone,
    requestMic,
    publishMic,
    disconnectRoom,
    participants,
    isConnected: () => Boolean(room),
  };
}
