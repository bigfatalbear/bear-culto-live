-- =============================================================================
-- BEAR CULTO LIVE · funções e gatilhos
-- Executar DEPOIS de schema.sql e ANTES de policies.sql.
-- Todas as funções usam CREATE OR REPLACE: arquivo idempotente.
-- Nenhuma chave secreta é gravada no banco ou neste arquivo.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Atualização automática de updated_at
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_igrejas_updated_at on public.igrejas;
create trigger trg_igrejas_updated_at
  before update on public.igrejas
  for each row execute function public.set_updated_at();

drop trigger if exists trg_perfis_updated_at on public.perfis;
create trigger trg_perfis_updated_at
  before update on public.perfis
  for each row execute function public.set_updated_at();

drop trigger if exists trg_cultos_updated_at on public.cultos;
create trigger trg_cultos_updated_at
  before update on public.cultos
  for each row execute function public.set_updated_at();

drop trigger if exists trg_culto_estado_updated_at on public.culto_estado;
create trigger trg_culto_estado_updated_at
  before update on public.culto_estado
  for each row execute function public.set_updated_at();

drop trigger if exists trg_cenas_updated_at on public.cenas;
create trigger trg_cenas_updated_at
  before update on public.cenas
  for each row execute function public.set_updated_at();

drop trigger if exists trg_fila_palavra_updated_at on public.fila_palavra;
create trigger trg_fila_palavra_updated_at
  before update on public.fila_palavra
  for each row execute function public.set_updated_at();

drop trigger if exists trg_configuracoes_updated_at on public.configuracoes;
create trigger trg_configuracoes_updated_at
  before update on public.configuracoes
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Perfil automático para cada usuário autenticado/anonymous do Supabase Auth
-- -----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.perfis (id, nome, role)
  values (
    new.id,
    coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'nome'), ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      'Membro'
    ),
    'membro'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- -----------------------------------------------------------------------------
-- Verificações de papel: SECURITY DEFINER para não depender do RLS de perfis.
-- Chamadas dentro das políticas: is_pastor(auth.uid()), is_admin(auth.uid()).
-- -----------------------------------------------------------------------------
create or replace function public.is_pastor(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.perfis p
    where p.id = uid and p.role in ('pastor', 'admin')
  );
$$;

create or replace function public.is_admin(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.perfis p
    where p.id = uid and p.role = 'admin'
  );
$$;

-- -----------------------------------------------------------------------------
-- Promover/rebaixar perfil: somente admin pode chamar.
-- Uso: select public.promover_perfil('<uuid-do-perfil>', 'pastor');
-- O próprio admin não pode alterar seu papel por esta RPC (evita tráfego
-- de privilégio acidental); use o painel do Supabase para isso.
-- -----------------------------------------------------------------------------
create or replace function public.promover_perfil(p_perfil_id uuid, p_role text)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_atual text;
begin
  if coalesce(auth.uid(), '00000000-0000-0000-0000-000000000000'::uuid) = '00000000-0000-0000-0000-000000000000'::uuid then
    raise exception 'É necessário estar autenticado para promover um perfil';
  end if;

  if not public.is_admin(auth.uid()) then
    raise exception 'Somente administradores podem alterar papéis';
  end if;

  if p_role not in ('membro', 'pastor', 'admin') then
    raise exception 'Papel inválido: use membro, pastor ou admin';
  end if;

  if p_perfil_id = auth.uid() then
    raise exception 'Administrador não pode alterar o próprio papel por RPC';
  end if;

  select role into v_atual from public.perfis where id = p_perfil_id;
  if not found then
    return false;
  end if;

  if v_atual = p_role then
    return true;
  end if;

  update public.perfis set role = p_role where id = p_perfil_id;
  return true;
end;
$$;

-- -----------------------------------------------------------------------------
-- Contadores seguros: gravam via SECURITY DEFINER sem liberar UPDATE da tabela.
-- O cliente deve evitar spam (debounce de ~1s no botão de amém).
-- -----------------------------------------------------------------------------
create or replace function public.incrementar_ouvintes(
  p_estado_id uuid,
  p_delta integer default 1
)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_total integer;
begin
  if p_delta is null or p_delta = 0 or abs(p_delta) > 1000 then
    raise exception 'Delta de ouvintes inválido';
  end if;

  update public.culto_estado
     set ouvintes_count = greatest(0, ouvintes_count + p_delta)
   where id = p_estado_id
  returning ouvintes_count into v_total;

  return coalesce(v_total, 0);
end;
$$;

create or replace function public.incrementar_amem(p_estado_id uuid)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_total integer;
  v_culto uuid;
begin
  update public.culto_estado
     set amens_count = amens_count + 1
   where id = p_estado_id
  returning amens_count, culto_id into v_total, v_culto;

  if v_culto is not null then
    insert into public.eventos_culto (culto_id, tipo, meta)
    values (v_culto, 'AMEM', jsonb_build_object('origem', 'rpc'));
  end if;

  return coalesce(v_total, 0);
end;
$$;

-- -----------------------------------------------------------------------------
-- Permissões de execução (RLS continua sendo a autoridade de acesso)
-- -----------------------------------------------------------------------------
revoke all on function public.set_updated_at() from public;
revoke all on function public.handle_new_user() from public;
revoke all on function public.promover_perfil(uuid, text) from public;
revoke all on function public.incrementar_ouvintes(uuid, integer) from public;
revoke all on function public.incrementar_amem(uuid) from public;

grant execute on function public.is_pastor(uuid) to anon, authenticated;
grant execute on function public.is_admin(uuid) to anon, authenticated;
grant execute on function public.promover_perfil(uuid, text) to authenticated;
grant execute on function public.incrementar_ouvintes(uuid, integer) to anon, authenticated;
grant execute on function public.incrementar_amem(uuid) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Primeiro pastor: quem abrir a mesa do pastor primeiro recebe o papel.
-- Somente se ainda não existir pastor/admin no projeto.
-- -----------------------------------------------------------------------------
create or replace function public.reivindicar_pastor()
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then return false; end if;
  if exists (select 1 from public.perfis where role in ('pastor', 'admin')) then return false; end if;
  insert into public.perfis (id, nome, role)
  values (v_uid, 'Pastor', 'pastor')
  on conflict (id) do update set role = 'pastor', updated_at = now();
  return true;
end;
$$;

revoke all on function public.reivindicar_pastor() from public;
grant execute on function public.reivindicar_pastor() to authenticated;

-- Fim de functions.sql
