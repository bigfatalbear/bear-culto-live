// Motor de cenas estilo OBS, simplificado: estado + transição + sincronização.
import { state } from '../core/state.js?v=7';
import { activate, mergeScenes, syncScenes } from './scene-manager.js?v=7';

export const obs = {
  scenes: () => state.scenes,
  current: () => state.scene,
  merge: (remote) => mergeScenes(remote),
  sync: (remote) => syncScenes(remote),
  activate: (id, options) => activate(id, options),
};
