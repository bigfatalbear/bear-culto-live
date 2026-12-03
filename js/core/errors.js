import { humanError } from './utils.js';
import { logger } from './logger.js';

export function safeRun(fn, fallback = undefined) {
  try { return fn(); } catch (error) { logger.error('Erro capturado', error); return fallback; }
}

export async function safeRunAsync(fn, fallback = undefined) {
  try { return await fn(); } catch (error) { logger.error('Erro assíncrono capturado', error); return fallback; }
}

export function friendlyMessage(error) { return humanError(error); }
