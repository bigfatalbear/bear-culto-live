// BEAR CULTO LIVE · onboarding do membro: nome salvo localmente e checagem de áudio.
import { uid } from '../core/utils.js?v=7';
import { safeRunAsync } from '../core/errors.js?v=7';
import { loadConfig, saveConfig } from '../core/config.js?v=7';
import { localGet, localSet } from '../db/local.js?v=7';
import { audio } from '../audio/audio-engine.js?v=7';
import { listMicrophones, requestMicrophoneAccess, watchDevices } from '../audio/microphone.js?v=7';

const PROFILE_KEY = 'member';

export async function getMemberProfile() {
  return (await safeRunAsync(() => localGet('profile', PROFILE_KEY), null)) || {};
}

export async function getMemberName() {
  const profile = await getMemberProfile();
  return String(profile.name || loadConfig().memberName || '').trim();
}

export async function saveMemberName(value) {
  const name = String(value || '').trim().slice(0, 80);
  const profile = await getMemberProfile();
  await localSet('profile', PROFILE_KEY, {
    ...profile,
    name,
    updatedAt: new Date().toISOString(),
  });
  saveConfig({ memberName: name });
  return name;
}

export async function getMemberIdentity() {
  const profile = await getMemberProfile();
  if (profile.livekitIdentity) return String(profile.livekitIdentity);
  const identity = `bcl-${uid()}`;
  await localSet('profile', PROFILE_KEY, { ...profile, livekitIdentity: identity });
  return identity;
}

export function initOnboarding({ onComplete, onMessage } = {}) {
  const root = document.getElementById('onboarding');
  const input = document.getElementById('member-name');
  const saveBtn = document.getElementById('btn-save-name');
  const testBtn = document.getElementById('btn-test-sound');
  const micBtn = document.getElementById('btn-mic-access');
  const deviceSelect = document.getElementById('mic-select');
  const status = document.getElementById('audio-check-status');
  const nameStatus = document.getElementById('name-status');
  const continueBtn = document.getElementById('btn-onboarding-continue');

  let micGranted = false;
  let unwatchDevices = () => {};

  const setStatus = (text) => { if (status) status.textContent = String(text || ''); };

  async function refreshDevices() {
    if (!deviceSelect) return;
    const list = (await safeRunAsync(() => listMicrophones(), [])) || [];
    const saved = String(loadConfig().micDeviceId || '');
    deviceSelect.replaceChildren();
    if (!list.length) {
      const option = document.createElement('option');
      option.value = '';
      option.textContent = micGranted ? 'Nenhum microfone encontrado' : 'Permita o microfone para ver os dispositivos';
      deviceSelect.append(option);
      return;
    }
    list.forEach((device, index) => {
      const option = document.createElement('option');
      option.value = device.deviceId || '';
      option.textContent = device.label || `Microfone ${index + 1}`;
      deviceSelect.append(option);
    });
    if (saved && list.some((device) => device.deviceId === saved)) deviceSelect.value = saved;
  }

  saveBtn?.addEventListener('click', async () => {
    const typed = String(input?.value || '');
    if (!typed.trim()) {
      if (nameStatus) nameStatus.textContent = 'Digite seu nome para continuar.';
      input?.focus();
      return;
    }
    const name = await saveMemberName(typed);
    if (input) input.value = name;
    if (nameStatus) nameStatus.textContent = `Nome salvo neste aparelho: ${name}.`;
    onMessage?.(`Olá, ${name}! Seu nome foi salvo neste aparelho.`);
  });

  testBtn?.addEventListener('click', async () => {
    const ok = await safeRunAsync(async () => {
      await audio.playTestTone(880, 600);
      return true;
    }, false);
    setStatus(ok
      ? 'Bipe tocado. Se não ouviu, aumente o volume do aparelho.'
      : 'Não foi possível testar o som neste aparelho agora.');
  });

  micBtn?.addEventListener('click', async () => {
    const granted = Boolean(await safeRunAsync(() => requestMicrophoneAccess(), false));
    micGranted = granted;
    await refreshDevices();
    if (granted) {
      setStatus('Microfone permitido. Escolha seu dispositivo, se desejar.');
    } else {
      const message = 'Permissão não concedida. Verifique as permissões do navegador.';
      setStatus(message);
      onMessage?.(message);
    }
  });

  deviceSelect?.addEventListener('change', () => {
    saveConfig({ micDeviceId: deviceSelect.value });
    setStatus('Microfone preferido salvo neste aparelho.');
  });

  continueBtn?.addEventListener('click', async () => {
    const typed = String(input?.value || '').trim();
    const current = await getMemberName();
    if (!typed && !current) {
      if (nameStatus) nameStatus.textContent = 'Digite seu nome para continuar.';
      input?.focus();
      return;
    }
    const finalName = typed ? await saveMemberName(typed) : current;
    hide();
    onComplete?.(finalName);
  });

  async function show() {
    const name = await getMemberName();
    if (input) input.value = name;
    if (nameStatus) {
      nameStatus.textContent = name
        ? 'Nome salvo neste aparelho. Você pode alterá-lo quando quiser.'
        : 'Digite apenas seu nome. Não é necessário criar conta.';
    }
    if (root) root.hidden = false;
    await refreshDevices();
    input?.focus();
  }

  function hide() {
    if (root) root.hidden = true;
  }

  async function isComplete() {
    return Boolean(await getMemberName());
  }

  unwatchDevices = watchDevices(() => { if (micGranted) refreshDevices(); });

  return {
    show,
    hide,
    isComplete,
    destroy() { unwatchDevices(); },
  };
}
