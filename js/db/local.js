// IndexedDB local-first: config, perfil, favoritos, Bíblia, último estado e fila de saída.
import { PROJECT_ID } from '../core/config.js?v=7';

const DB_NAME = 'bear-culto-live';
const VERSION = 1;
const STORES = ['config', 'profile', 'favorites', 'bible', 'lastState', 'outbox'];
let dbPromise;

function open() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      STORES.forEach((name) => { if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: 'key' }); });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function tx(store, mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const req = fn(t.objectStore(store));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function localGet(store, key) {
  try { return (await tx(store, 'readonly', (s) => s.get(key)))?.value; } catch { return undefined; }
}
export async function localSet(store, key, value) {
  try { return await tx(store, 'readwrite', (s) => s.put({ key, value, project: PROJECT_ID })); } catch { return undefined; }
}
export async function localDelete(store, key) {
  try { return await tx(store, 'readwrite', (s) => s.delete(key)); } catch { return undefined; }
}
export async function localAll(store) {
  try { return (await tx(store, 'readonly', (s) => s.getAll()))?.map((row) => row.value) ?? []; } catch { return []; }
}
export async function localUsage() {
  if (!navigator.storage?.estimate) return { usage: 0, quota: 0 };
  const e = await navigator.storage.estimate();
  return { usage: e.usage || 0, quota: e.quota || 0 };
}
export async function clearLocalData() {
  const db = await open();
  await Promise.all(STORES.map((name) => new Promise((resolve) => {
    const t = db.transaction(name, 'readwrite');
    t.objectStore(name).clear();
    t.oncomplete = resolve;
    t.onerror = resolve;
  })));
}
