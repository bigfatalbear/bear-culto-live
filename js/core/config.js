// BEAR CULTO LIVE · identificador técnico: 2dfce9de-de4b-57ae-a291-a170c20195cd
const KEY = 'bcl.config.v1';

export const PROJECT_ID = '2dfce9de-de4b-57ae-a291-a170c20195cd';

// IDs estáveis criados por database/seed.sql (tenant único por instalação).
export const TENANT = {
  igrejaId: '2dfce9de-0000-4000-8000-000000000001',
  cultoId: '2dfce9de-0000-4000-8000-000000000002',
  estadoId: '2dfce9de-0000-4000-8000-000000000003',
};

export const DEFAULT_CONFIG = {
  churchName: 'PIBENS',
  serviceTitle: 'Culto ao vivo',
  // Chave publishable pública (segura para frontend); nunca service_role/sb_secret_/sbp_.
  supabaseUrl: 'https://ichxiilizeysmroglrvj.supabase.co',
  supabasePublishableKey: 'sb_publishable_I07mchUG6jw1Q5MGk4mLRA_Iyf9Ckye',
  livekitUrl: '',
  livekitTokenEndpoint: '',
  aiEnabled: false,
  language: 'pt-BR',
  transitionMs: 400,
  defaultVolume: 0.8,
  theme: 'light',
  primaryColor: '#1E3A8A',
  logoUrl: '',
  verseFontScale: 1,
};

export function loadConfig() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    // Migração: nomes antigos salvos no aparelho não podem sobrescrever a identidade atual.
    if (saved.churchName === 'Igreja BEAR') saved.churchName = DEFAULT_CONFIG.churchName;
    return { ...DEFAULT_CONFIG, ...saved };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

export function saveConfig(patch) {
  const next = { ...loadConfig(), ...patch };
  localStorage.setItem(KEY, JSON.stringify(next));
  return next;
}

export function supabaseConfig() {
  const c = loadConfig();
  return { url: c.supabaseUrl, key: c.supabasePublishableKey };
}
