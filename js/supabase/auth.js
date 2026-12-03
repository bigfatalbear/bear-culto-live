import { getSupabase, ensureSession } from './client.js?v=7';

export async function currentUser() { return ensureSession(); }

export async function currentRole() {
  const user = await ensureSession();
  if (!user) return 'convidado';
  const client = await getSupabase();
  if (!client) return 'convidado';
  const { data } = await client.from('perfis').select('role').eq('id', user.id).maybeSingle();
  return data?.role || 'membro';
}

export async function signOut() {
  const client = await getSupabase();
  if (client) await client.auth.signOut();
}
