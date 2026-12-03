// Mesa do pastor: microfone local, VU meter e publição no LiveKit.
import { audio } from '../audio/audio-engine.js?v=7';
import { publishMicrophone } from '../audio/audio-webrtc.js?v=7';
import { listMicrophones, requestMicrophoneAccess, watchDevices } from '../audio/microphone.js?v=7';
import { safeRunAsync } from '../core/errors.js?v=7';
import { clamp } from '../core/utils.js?v=7';

export function initPastorAudio({ onMeter, onMessage } = {}) {
  let deviceId = '';
  let active = false;
  let volume = 0.8;

  audio.onMeter = (value) => onMeter?.(value);

  async function refreshDevices() {
    return safeRunAsync(async () => {
      const granted = await requestMicrophoneAccess();
      const list = await listMicrophones();
      if (!granted) onMessage?.('Permissão não concedida. Verifique as permissões do navegador.');
      return list;
    }, []);
  }

  function populateSelect(select, list) {
    if (!select) return;
    select.replaceChildren();
    const def = document.createElement('option');
    def.value = '';
    def.textContent = 'Microfone padrão';
    select.append(def);
    list.forEach((device, index) => {
      const option = document.createElement('option');
      option.value = device.deviceId;
      option.textContent = device.label || `Microfone ${index + 1}`;
      select.append(option);
    });
    if (deviceId && list.some((d) => d.deviceId === deviceId)) select.value = deviceId;
  }

  async function start(selected = deviceId) {
    deviceId = selected || '';
    await audio.start(deviceId);
    audio.setVolume(volume);
    const published = await safeRunAsync(() => publishMicrophone(true), false);
    active = true;
    if (!published) onMessage?.('Microfone ligado neste aparelho. A transmissão pode não estar configurada.');
    return active;
  }

  async function stop() {
    await safeRunAsync(() => publishMicrophone(false), false);
    audio.stop();
    active = false;
    onMeter?.(null);
  }

  async function toggle(selected) {
    if (active) { await stop(); return false; }
    await start(selected);
    return true;
  }

  async function testTone() {
    return safeRunAsync(async () => { await audio.playTestTone(880, 500); return true; }, false);
  }

  function setVolume(value) {
    volume = clamp(Number(value) || 0, 0, 1);
    audio.setVolume(volume);
  }

  return {
    start, stop, toggle, testTone, setVolume, refreshDevices, populateSelect,
    isActive: () => active,
    watch: (cb) => watchDevices(cb),
  };
}
