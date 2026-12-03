import { PROJECT_ID } from './config.js?v=7';

const LEVELS = { debug: 0, info: 1, warn: 2, error: 3 };
let active = LEVELS.info;

function redact(value) {
  if (typeof value === 'string') {
    return value
      .replace(/sbp_[A-Za-z0-9_-]+/g, 'sbp_***')
      .replace(/sb_secret_[A-Za-z0-9_-]+/g, 'sb_secret_***')
      .replace(/eyJ[A-Za-z0-9._-]{10,}/g, 'jwt_***');
  }
  if (value instanceof Error) return { name: value.name, message: redact(value.message) };
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, redact(v)]));
  }
  return value;
}

function emit(level, args) {
  if (LEVELS[level] < active) return;
  const prefix = `[BEAR CULTO LIVE][${PROJECT_ID}]`;
  const safe = args.map(redact);
  if (LEVELS[level] >= LEVELS.warn) console.warn(prefix, ...safe);
  else console.info(prefix, ...safe);
}

export const logger = {
  setLevel(name) { if (name in LEVELS) active = LEVELS[name]; },
  debug(...args) { emit('debug', args); },
  info(...args) { emit('info', args); },
  warn(...args) { emit('warn', args); },
  error(...args) { emit('error', args); },
};
