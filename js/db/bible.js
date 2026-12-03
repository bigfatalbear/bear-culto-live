// Bíblia offline: conteúdo importado pelo administrador (licença de redistribuição é responsabilidade do administrador).
import { localGet, localSet, localAll } from './local.js?v=7';

const normalize = (v) => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export async function importBible(data) {
  const verses = Array.isArray(data) ? data : data.verses;
  if (!Array.isArray(verses)) throw new Error('Arquivo de Bíblia inválido.');
  const clean = verses
    .filter((v) => v && v.book && v.chapter && v.verse && v.text)
    .map((v) => ({
      book: String(v.book), chapter: Number(v.chapter), verse: Number(v.verse), text: String(v.text),
    }));
  if (!clean.length) throw new Error('Nenhum versículo válido encontrado.');
  await localSet('bible', 'verses', clean);
  return clean.length;
}

export async function getBible() { return (await localGet('bible', 'verses')) || []; }

export async function searchBible(query, limit = 50) {
  const q = normalize(query).trim();
  if (!q) return [];
  const parts = q.split(/\s+/);
  const verses = await getBible();
  return verses.filter((v) => {
    const hay = normalize(`${v.book} ${v.chapter} ${v.verse} ${v.text}`);
    return parts.every((p) => hay.includes(p));
  }).slice(0, limit);
}

export async function getVerse(book, chapter, verse) {
  const verses = await getBible();
  return verses.find((v) => normalize(v.book) === normalize(book) && v.chapter === Number(chapter) && v.verse === Number(verse));
}

export async function addFavorite(verse) {
  const id = `${verse.book}|${verse.chapter}|${verse.verse}`;
  await localSet('favorites', id, { ...verse, id, order: Date.now() });
}
export async function removeFavorite(id) { return localSet('favorites', id, null); }
export async function listFavorites() {
  const all = await localAll('favorites');
  return all.filter(Boolean).sort((a, b) => (a.order || 0) - (b.order || 0));
}
