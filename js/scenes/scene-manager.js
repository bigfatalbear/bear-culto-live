import { state, setState } from '../core/state.js?v=7';
import { upsert, logEvent } from '../supabase/database.js?v=7';
import { renderScene } from './scene-renderer.js?v=7';
import { animateScene } from './transitions.js?v=7';

export const DEFAULT_SCENES = [
  { id: 'SCENE_01', nome: 'ABERTURA', tipo: 'abertura', conteudo: { titulo: 'Bem-vindo ao culto' }, ordem: 1, transicao: 'FADE', duracao: 400, ativo: false },
  { id: 'SCENE_02', nome: 'AO VIVO', tipo: 'ao_vivo', conteudo: { titulo: 'Culto ao vivo' }, ordem: 2, transicao: 'FADE', duracao: 400, ativo: false },
  { id: 'SCENE_03', nome: 'VERSÍCULO', tipo: 'versiculo', conteudo: { titulo: 'Palavra de Deus', referencia: '', texto: '' }, ordem: 3, transicao: 'FADE', duracao: 400, ativo: false },
  { id: 'SCENE_04', nome: 'LOUVOR', tipo: 'louvor', conteudo: { titulo: 'Louvor' }, ordem: 4, transicao: 'SLIDE_UP', duracao: 400, ativo: false },
  { id: 'SCENE_05', nome: 'ORAÇÃO', tipo: 'oracao', conteudo: { titulo: 'Oração' }, ordem: 5, transicao: 'FADE', duracao: 400, ativo: false },
  { id: 'SCENE_06', nome: 'AVISOS', tipo: 'avisos', conteudo: { titulo: 'Avisos' }, ordem: 6, transicao: 'FADE', duracao: 400, ativo: false },
  { id: 'SCENE_07', nome: 'ENCERRAMENTO', tipo: 'encerramento', conteudo: { titulo: 'Deus abençoe você' }, ordem: 7, transicao: 'FADE', duracao: 400, ativo: false },
];

export function mergeScenes(remote) {
  const list = Array.isArray(remote) && remote.length ? remote : DEFAULT_SCENES;
  setState({ scenes: list.slice().sort((a, b) => (a.ordem || 0) - (b.ordem || 0)) });
  return state.scenes;
}

export async function syncScenes(remote) {
  mergeScenes(remote);
  const current = state.scenes.find((s) => s.id === state.service?.cena_atual) || state.scenes[1] || state.scenes[0];
  if (current) await activate(current.id, { broadcast: false, quiet: true });
}

export async function activate(id, { broadcast = true, verse = null } = {}) {
  const scene = state.scenes.find((s) => s.id === id);
  if (!scene) return null;
  const content = { ...scene.conteudo };
  if (verse && scene.tipo === 'versiculo') {
    content.referencia = `${verse.book} ${verse.chapter}:${verse.verse}`;
    content.texto = verse.text;
  }
  const next = { ...scene, conteudo: content, ativo: true };
  setState({ scene: next });
  renderScene(next);
  animateScene(scene.transicao || 'FADE');
  if (broadcast && state.service?.id) {
    await upsert('culto_estado', {
      id: state.service.id,
      cena_atual: next.id,
      versiculo_ref: content.referencia || null,
      versiculo_texto: content.texto || null,
      updated_at: new Date().toISOString(),
    });
    await logEvent('CENA_ALTERADA', { cena: next.id });
  }
  return next;
}

export function sceneLabel(scene) { return scene?.nome || '—'; }
