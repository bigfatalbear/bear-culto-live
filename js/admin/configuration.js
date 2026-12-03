import { loadConfig, saveConfig } from '../core/config.js?v=7';
import { getSupabase, resetClient } from '../supabase/client.js?v=7';
import { safeRunAsync } from '../core/errors.js?v=7';

const $ = (id) => document.getElementById(id);

export function fillConfigForm() {
  const c = loadConfig();
  $('s-church').value = c.churchName || '';
  $('s-title').value = c.serviceTitle || '';
  $('s-logo').value = c.logoUrl || '';
  $('s-transition').value = String(c.transitionMs || 400);
  $('s-volume').value = String(c.defaultVolume ?? 0.8);
  $('s-url').value = c.supabaseUrl || '';
  $('s-key').value = c.supabasePublishableKey || '';
  $('s-livekit-url').value = c.livekitUrl || '';
  $('s-livekit-token').value = c.livekitTokenEndpoint || '';
  $('s-ai').checked = Boolean(c.aiEnabled);
  $('s-language').value = c.language || 'pt-BR';
  $('s-theme').value = c.theme || 'light';
  $('s-color').value = c.primaryColor || '#1E3A8A';
  $('s-font').value = String(c.verseFontScale || 1);
  $('s-reduced').checked = Boolean(c.reducedMotion);
}

export function bindConfigurationForm(toast) {
  $('config-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const key = $('s-key').value.trim();
    if (/^sb_secret_|^sbp_|^eyJ/.test(key)) {
      toast('Essa chave é privada. Use apenas a chave pública publishable/anon.', 'error');
      return;
    }
    const next = saveConfig({
      churchName: $('s-church').value.trim() || 'Igreja',
      serviceTitle: $('s-title').value.trim() || 'Culto ao vivo',
      logoUrl: $('s-logo').value.trim(),
      transitionMs: Math.max(0, Math.min(2000, Number($('s-transition').value) || 400)),
      defaultVolume: Math.max(0, Math.min(1, Number($('s-volume').value) || 0.8)),
      supabaseUrl: $('s-url').value.trim(),
      supabasePublishableKey: key,
      livekitUrl: $('s-livekit-url').value.trim(),
      livekitTokenEndpoint: $('s-livekit-token').value.trim(),
      aiEnabled: $('s-ai').checked,
      language: $('s-language').value,
      theme: $('s-theme').value,
      primaryColor: $('s-color').value,
      verseFontScale: Math.max(0.8, Math.min(2, Number($('s-font').value) || 1)),
      reducedMotion: $('s-reduced').checked,
    });
    resetClient();
    document.documentElement.dataset.theme = next.theme;
    document.documentElement.style.setProperty('--font-scale', String(next.verseFontScale));
    document.documentElement.style.setProperty('--primary', next.primaryColor);
    toast('Configuração salva neste aparelho.', 'success');
  });

  $('btn-test-supabase').addEventListener('click', async () => {
    resetClient();
    const client = await getSupabase();
    if (!client) return toast('Informe URL e chave pública do Supabase.', 'warning');
    const result = await safeRunAsync(async () => {
      const { error } = await client.from('culto_estado').select('id').limit(1);
      if (error) throw error;
      return true;
    }, false);
    toast(result ? '✓ Supabase conectado.' : '✗ Não foi possível conectar. Confira URL, chave e RLS.', result ? 'success' : 'error');
  });

  $('btn-test-livekit').addEventListener('click', () => {
    const c = loadConfig();
    const okUrl = /^wss:\/\//.test(c.livekitUrl);
    const okToken = /^https:\/\//.test(c.livekitTokenEndpoint);
    toast(okUrl && okToken
      ? '✓ Configuração do LiveKit válida. O token é gerado somente no servidor.'
      : '⚠ Informe URL wss:// e endpoint https:// de token.', okUrl && okToken ? 'success' : 'warning');
  });
}
