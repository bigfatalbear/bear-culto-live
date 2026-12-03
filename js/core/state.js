// Máquina de estados central — não espalhar estados soltos pelo código.
export const APP_STATES = ['APP_LOADING', 'OFFLINE', 'CONNECTING', 'CONNECTED', 'LIVE', 'PAUSED', 'RECONNECTING', 'ERROR', 'ENDED'];
export const MIC_STATES = ['MUTED', 'REQUESTING', 'ACTIVE', 'BLOCKED', 'ERROR'];
export const PART_STATES = ['IDLE', 'WAITING', 'APPROVED', 'ON_AIR', 'FINISHED', 'CANCELLED'];

const transitions = {
  APP_LOADING: ['OFFLINE', 'CONNECTING', 'ERROR'],
  OFFLINE: ['CONNECTING', 'APP_LOADING'],
  CONNECTING: ['CONNECTED', 'LIVE', 'OFFLINE', 'RECONNECTING', 'ERROR'],
  CONNECTED: ['LIVE', 'PAUSED', 'OFFLINE', 'RECONNECTING', 'ENDED', 'ERROR'],
  LIVE: ['PAUSED', 'ENDED', 'RECONNECTING', 'ERROR', 'OFFLINE'],
  PAUSED: ['LIVE', 'ENDED', 'RECONNECTING', 'ERROR', 'OFFLINE'],
  RECONNECTING: ['CONNECTED', 'LIVE', 'OFFLINE', 'ERROR', 'ENDED'],
  ERROR: ['CONNECTING', 'RECONNECTING', 'OFFLINE'],
  ENDED: ['CONNECTING', 'APP_LOADING'],
};

export const state = {
  app: 'APP_LOADING',
  mic: 'MUTED',
  participant: 'IDLE',
  online: typeof navigator !== 'undefined' ? navigator.onLine : true,
  config: null,
  profile: null,
  service: null,
  scene: null,
  scenes: [],
  queue: [],
  prayers: [],
  amens: 0,
  listeners: 0,
  lastSyncAt: null,
};

const subscribers = new Set();

export function subscribe(fn) {
  subscribers.add(fn);
  return () => subscribers.delete(fn);
}

export function setState(patch) {
  if (patch.app && patch.app !== state.app && !transitions[state.app]?.includes(patch.app)) {
    // Transição não declarada é ignorada para evitar estados impossíveis.
    return false;
  }
  Object.assign(state, patch);
  subscribers.forEach((fn) => fn(state));
  return true;
}

export function setApp(next) { return setState({ app: next }); }
export function setMic(next) { return setState({ mic: next }); }
export function setParticipant(next) { return setState({ participant: next }); }
