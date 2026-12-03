// BEAR CULTO LIVE · painel administrativo.
import { boot, registerSW } from '../core/app.js?v=7';
import { loadConfig } from '../core/config.js?v=7';
import { getBible, importBible } from '../db/bible.js?v=7';
import { localAll, localSet, clearLocalData } from '../db/local.js?v=7';
import { setupInstall } from '../pwa/install.js?v=7';
import { safeRunAsync } from '../core/errors.js?v=7';
import { fillConfigForm, bindConfigurationForm } from './configuration.js?v=7';
import { runDiagnostics } from './diagnostics.js?v=7';

const $ = (id) => document.getElementById(id);
boot('Admin');
registerSW();
setupInstall($('btn-install'));
setupInstall($('btn-install-2'));

function toast(text, kind = 'info') {
  const box = $('toasts');
  if (!box) return;
  const el = document.createElement('div');
  el.className = `toast toast--${kind === 'success' ? 'success' : kind}`;
  el.textContent = String(text);
  box.append(el);
  setTimeout(() => el.remove(), 4200);
}

async function updateBibleCount() {
  const list = await safeRunAsync(() => getBible(), []);
  $('bible-count').textContent = String((list || []).length);
}

async function importBibleFile(event) {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    const count = await importBible(data);
    await updateBibleCount();
    toast(`✓ ${count} versículos importados neste aparelho.`, 'success');
  } catch (error) {
    toast(`✗ Falha ao importar: ${error?.message || 'arquivo inválido'}`, 'error');
  }
}

async function exportBackup() {
  const stores = ['config', 'profile', 'favorites', 'bible', 'lastState', 'outbox'];
  const payload = { app: 'bear-culto-live', exportedAt: new Date().toISOString(), config: loadConfig(), stores: {} };
  for (const store of stores) payload.stores[store] = await localAll(store);
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `bear-culto-live-backup-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
  toast('Backup exportado.', 'success');
}

async function restoreBackup(event) {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (data.app !== 'bear-culto-live' || !data.stores) throw new Error('Backup incompatível.');
    for (const [store, rows] of Object.entries(data.stores)) {
      for (const row of rows || []) if (row?.key !== undefined) await localSet(store, row.key, row.value);
    }
    await updateBibleCount();
    toast('Backup restaurado neste aparelho.', 'success');
  } catch (error) {
    toast(`✗ Falha ao restaurar: ${error?.message || 'arquivo inválido'}`, 'error');
  }
}

async function copyPix() {
  const code = $('pix-code').textContent.trim();
  try {
    if (!navigator.clipboard?.writeText) throw new Error('clipboard indisponível');
    await navigator.clipboard.writeText(code);
  } catch {
    const temp = document.createElement('textarea');
    temp.value = code;
    temp.style.position = 'fixed';
    temp.style.opacity = '0';
    document.body.append(temp);
    temp.select();
    document.execCommand('copy');
    temp.remove();
  }
  $('pix-status').textContent = '✓ Código PIX copiado!';
}

fillConfigForm();
bindConfigurationForm(toast);
$('btn-run-diag').addEventListener('click', () => void runDiagnostics());
$('btn-import-bible').addEventListener('click', () => $('bible-file').click());
$('bible-file').addEventListener('change', importBibleFile);
$('btn-export').addEventListener('click', () => void exportBackup());
$('btn-import-backup').addEventListener('click', () => $('backup-file').click());
$('backup-file').addEventListener('change', restoreBackup);
$('btn-clear-all').addEventListener('click', async () => {
  if (!window.confirm('Apagar TODOS os dados locais deste aparelho?')) return;
  await clearLocalData();
  await updateBibleCount();
  toast('Dados locais apagados.');
});
$('btn-pix').addEventListener('click', () => { $('pix-modal').hidden = false; });
$('btn-close-pix').addEventListener('click', () => { $('pix-modal').hidden = true; });
$('btn-copy-pix').addEventListener('click', () => void copyPix());

void updateBibleCount();
