// Cliente Supabase — somente chave PUBLICABLE. Nunca SERVICE_ROLE_KEY / sb_secret_ / sbp_.
import { supabaseConfig } from '../core/config.js?v=7';
import { logger } from '../core/logger.js?v=7';

let clientPromise = null;

export function isConfigured() {
  const { url, key } = supabaseConfig();
  return Boolean(url && key && /^https:\/\//.test(url));
}

export function resetClient() { clientPromise = null; }

export async function getSupabase() {
  if (!isConfigured()) return null;
  if (!clientPromise) {
    clientPromise = (async () => {
      const { url, key } = supabaseConfig();
      try {
        const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2');
        return createClient(url, key, {
          auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
        });
      } catch (error) {
        logger.warn('Supabase indisponível', error);
        clientPromise = null;
        return null;
      }
    })();
  }
  return clientPromise;
}

export async function ensureSession() {
  const client = await getSupabase();
  if (!client) return null;
  const { data } = await client.auth.getUser();
  if (data?.user) return data.user;
  const { data: anon, error } = await client.auth.signInAnonymously();
  if (error) { logger.warn('Sessão anônima falhou', error); return null; }
  return anon?.user || null;
}
