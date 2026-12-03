// Bootstrap compartilhado: configuração, estado, logger e monitor de conexão.
import { loadConfig, PROJECT_ID } from './config.js';
import { logger } from './logger.js';
import { setState, state } from './state.js';
import { startOfflineMonitor } from '../pwa/offline.js';

export function boot(appName) {
  const config = loadConfig();
  setState({ config, online: navigator.onLine });
  document.documentElement.style.setProperty('--font-scale', String(config.verseFontScale || 1));
  document.documentElement.dataset.theme = config.theme || 'light';
  startOfflineMonitor((online) => {
    setState({ online });
    if (!online) setState({ app: 'OFFLINE' });
  });
  logger.info(`${appName} iniciado`, { id: PROJECT_ID, online: state.online });
  return config;
}

export function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  if (!/^https?:$/.test(location.protocol)) return;
  navigator.serviceWorker.register(new URL('./sw.js', location.href), { scope: './' })
    .catch((error) => logger.warn('Service worker não registrado', error));
}
