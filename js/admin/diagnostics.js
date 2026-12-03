import { diagnoseAudio } from '../audio/audio-diagnostics.js';
import { isConfigured as supabaseConfigured, getSupabase } from '../supabase/client.js';
import { isLiveKitConfigured } from '../audio/audio-webrtc.js';
import { safeRunAsync } from '../core/errors.js';

const $ = (id) => document.getElementById(id);

export async function runDiagnostics() {
  const list = $('diag-list');
  if (!list) return;
  const items = diagnoseAudio().map((item) => ({ label: item.label, ok: item.ok, level: item.level }));
  items.push({ label: 'Supabase', ok: supabaseConfigured(), level: supabaseConfigured() ? 'ok' : 'warning' });
  items.push({ label: 'Realtime', ok: supabaseConfigured(), level: supabaseConfigured() ? 'ok' : 'warning' });
  items.push({ label: 'LiveKit', ok: isLiveKitConfigured(), level: isLiveKitConfigured() ? 'ok' : 'warning' });

  if (supabaseConfigured()) {
    const client = await getSupabase();
    const ok = Boolean(await safeRunAsync(async () => {
      const { error } = await client.from('culto_estado').select('id').limit(1);
      return !error;
    }, false));
    const found = items.find((i) => i.label === 'Supabase');
    if (found) { found.ok = ok; found.level = ok ? 'ok' : 'error'; }
  }

  list.replaceChildren();
  items.forEach((item) => {
    const li = document.createElement('li');
    li.className = 'list__item';
    li.textContent = `${item.level === 'ok' ? '✓' : item.level === 'warning' ? '⚠' : '✗'} ${item.label} — ${item.level === 'ok' ? 'OK' : item.level === 'warning' ? 'AVISO' : 'ERRO'}`;
    list.append(li);
  });
  return items;
}
