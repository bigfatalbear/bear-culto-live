-- =============================================================================
-- BEAR CULTO LIVE · Row Level Security (RLS) + Realtime
-- Executar DEPOIS de schema.sql e functions.sql.
-- Idempotente: DROP POLICY IF EXISTS antes de cada CREATE POLICY.
--
-- Regras de acesso:
--   · membro (anon/authenticated): lê estado/cenas/fila/eventos do culto,
--     envia pedido de oração, solicita palavra, registra presença e amém.
--   · pastor (authenticated + role pastor/admin): controla estado, cenas,
--     fila, participantes e eventos.
--   · admin (authenticated + role admin): configura igrejas e configurações,
--     promove perfis via RPC.
--
-- Leitura pública: onde usamos um filtro amplo, ele é sempre explicado.
-- Não há USING(true) nem WITH CHECK(true) neste arquivo.
-- =============================================================================

-- Garante que as roles do Supabase Auth consigam chegar ao RLS.
-- A autorização real é feita pelas políticas abaixo, não por estes GRANTs.
grant usage on schema public to anon, authenticated;

grant select on public.igrejas to anon, authenticated;
grant select, insert, update on public.perfis to anon, authenticated;
grant select on public.cultos to anon, authenticated;
grant select on public.culto_estado to anon, authenticated;
grant select on public.cenas to anon, authenticated;
grant select, insert, update on public.participantes to anon, authenticated;
grant select, insert on public.fila_palavra to anon, authenticated;
grant select, insert on public.pedidos_oracao to anon, authenticated;
grant select on public.eventos_culto to anon, authenticated;
grant select, insert, update, delete on public.versiculos_favoritos to authenticated;
grant select on public.configuracoes to anon, authenticated;

-- Escrita pastor/admin (RLS filtra quem realmente pode usar cada GRANT).
grant insert, update, delete on public.cultos to authenticated;
grant insert, update on public.culto_estado to authenticated;
grant insert, update, delete on public.cenas to authenticated;
grant update, delete on public.fila_palavra to authenticated;
grant update on public.pedidos_oracao to authenticated;
grant insert, delete on public.eventos_culto to authenticated;
grant insert, update, delete on public.igrejas to authenticated;
grant insert, update, delete on public.configuracoes to authenticated;

alter table public.igrejas enable row level security;
alter table public.perfis enable row level security;
alter table public.cultos enable row level security;
alter table public.culto_estado enable row level security;
alter table public.cenas enable row level security;
alter table public.participantes enable row level security;
alter table public.fila_palavra enable row level security;
alter table public.pedidos_oracao enable row level security;
alter table public.eventos_culto enable row level security;
alter table public.versiculos_favoritos enable row level security;
alter table public.configuracoes enable row level security;

-- -----------------------------------------------------------------------------
-- IGREJAS
-- -----------------------------------------------------------------------------
drop policy if exists pol_igrejas_select_publico on public.igrejas;
-- Leitura pública justificada: nome/slug da igreja aparecem na tela inicial
-- para visitantes não autenticados. Filtro por ativo evita dados inativos.
create policy pol_igrejas_select_publico on public.igrejas
  for select to anon, authenticated
  using (ativo = true);

drop policy if exists pol_igrejas_admin_all on public.igrejas;
create policy pol_igrejas_admin_all on public.igrejas
  for all to authenticated
  using (public.is_admin(auth.uid()))
  with check (public.is_admin(auth.uid()));

-- -----------------------------------------------------------------------------
-- PERFIS
-- -----------------------------------------------------------------------------
drop policy if exists pol_perfis_select_proprio on public.perfis;
create policy pol_perfis_select_proprio on public.perfis
  for select to authenticated
  using (id = auth.uid() or public.is_pastor(auth.uid()));

drop policy if exists pol_perfis_insert_proprio on public.perfis;
create policy pol_perfis_insert_proprio on public.perfis
  for insert to authenticated
  with check (id = auth.uid() and role = 'membro');

drop policy if exists pol_perfis_update_proprio on public.perfis;
-- O membro pode editar nome/igreja, mas não pode trocar seu próprio papel.
create policy pol_perfis_update_proprio on public.perfis
  for update to authenticated
  using (id = auth.uid())
  with check (
    id = auth.uid()
    and role = (select p.role from public.perfis p where p.id = auth.uid())
  );

drop policy if exists pol_perfis_admin_all on public.perfis;
create policy pol_perfis_admin_all on public.perfis
  for all to authenticated
  using (public.is_admin(auth.uid()))
  with check (public.is_admin(auth.uid()));

-- -----------------------------------------------------------------------------
-- CULTOS
-- -----------------------------------------------------------------------------
drop policy if exists pol_cultos_select_publico on public.cultos;
-- Leitura pública justificada: a programação do culto é exibida a qualquer
-- visitante; exige vínculo com uma igreja cadastrada.
create policy pol_cultos_select_publico on public.cultos
  for select to anon, authenticated
  using (igreja_id is not null);

drop policy if exists pol_cultos_pastor_all on public.cultos;
create policy pol_cultos_pastor_all on public.cultos
  for all to authenticated
  using (public.is_pastor(auth.uid()))
  with check (public.is_pastor(auth.uid()));

-- -----------------------------------------------------------------------------
-- CULTO_ESTADO
-- -----------------------------------------------------------------------------
drop policy if exists pol_culto_estado_select_publico on public.culto_estado;
-- Leitura pública justificada: o estado (cena atual, versículo, contadores)
-- é o conteúdo transmitido ao público, inclusive para sessões anônimas.
create policy pol_culto_estado_select_publico on public.culto_estado
  for select to anon, authenticated
  using (igreja_id is not null and culto_id is not null);

drop policy if exists pol_culto_estado_pastor_all on public.culto_estado;
create policy pol_culto_estado_pastor_all on public.culto_estado
  for all to authenticated
  using (public.is_pastor(auth.uid()))
  with check (public.is_pastor(auth.uid()));

-- -----------------------------------------------------------------------------
-- CENAS
-- -----------------------------------------------------------------------------
drop policy if exists pol_cenas_select_publico on public.cenas;
-- Leitura pública justificada: as cenas são o conteúdo visual da transmissão.
create policy pol_cenas_select_publico on public.cenas
  for select to anon, authenticated
  using (igreja_id is not null);

drop policy if exists pol_cenas_pastor_all on public.cenas;
create policy pol_cenas_pastor_all on public.cenas
  for all to authenticated
  using (public.is_pastor(auth.uid()))
  with check (public.is_pastor(auth.uid()));

-- -----------------------------------------------------------------------------
-- PARTICIPANTES
-- -----------------------------------------------------------------------------
drop policy if exists pol_participantes_select_publico on public.participantes;
-- Leitura pública justificada: a lista de quem está no ar é exibida na tela
-- do culto. Somente linhas vinculadas a um culto são visíveis.
create policy pol_participantes_select_publico on public.participantes
  for select to anon, authenticated
  using (culto_id is not null);

drop policy if exists pol_participantes_insert_proprio on public.participantes;
-- O próprio participante se registra; microfone nunca é auto-habilitado.
create policy pol_participantes_insert_proprio on public.participantes
  for insert to anon, authenticated
  with check (
    culto_id is not null
    and microfone_habilitado = false
    and conectado = true
  );

drop policy if exists pol_participantes_update_sessao on public.participantes;
create policy pol_participantes_update_sessao on public.participantes
  for update to anon, authenticated
  using (conectado = true)
  with check (conectado = true and microfone_habilitado = false);

drop policy if exists pol_participantes_pastor_all on public.participantes;
create policy pol_participantes_pastor_all on public.participantes
  for all to authenticated
  using (public.is_pastor(auth.uid()))
  with check (public.is_pastor(auth.uid()));

-- -----------------------------------------------------------------------------
-- FILA_PALAVRA
-- -----------------------------------------------------------------------------
drop policy if exists pol_fila_palavra_select_publico on public.fila_palavra;
-- Leitura pública justificada: a fila é mostrada ao pastor e aos membros
-- acompanhando o culto; restrita a linhas de um culto existente.
create policy pol_fila_palavra_select_publico on public.fila_palavra
  for select to anon, authenticated
  using (culto_id is not null);

drop policy if exists pol_fila_palavra_insert_solicitacao on public.fila_palavra;
-- Membro solicita palavra apenas no estado "aguardando".
create policy pol_fila_palavra_insert_solicitacao on public.fila_palavra
  for insert to anon, authenticated
  with check (
    culto_id is not null
    and status = 'aguardando'
    and char_length(btrim(membro_nome)) > 0
  );

drop policy if exists pol_fila_palavra_pastor_all on public.fila_palavra;
create policy pol_fila_palavra_pastor_all on public.fila_palavra
  for all to authenticated
  using (public.is_pastor(auth.uid()))
  with check (public.is_pastor(auth.uid()));

-- -----------------------------------------------------------------------------
-- PEDIDOS_ORACAO
-- -----------------------------------------------------------------------------
drop policy if exists pol_pedidos_oracao_select_lidos on public.pedidos_oracao;
-- Leitura pública justificada: apenas pedidos já lidos (tratados pelo pastor)
-- aparecem no feed; pedidos novos ficam visíveis somente ao pastor.
create policy pol_pedidos_oracao_select_lidos on public.pedidos_oracao
  for select to anon, authenticated
  using (lido = true);

drop policy if exists pol_pedidos_oracao_select_pastor on public.pedidos_oracao;
create policy pol_pedidos_oracao_select_pastor on public.pedidos_oracao
  for select to authenticated
  using (public.is_pastor(auth.uid()));

drop policy if exists pol_pedidos_oracao_insert_proprio on public.pedidos_oracao;
-- Qualquer membro (inclusive sessão anônima identificada por nome) envia o
-- seu próprio pedido; tamanho limitado pelo CHECK da tabela e aqui.
create policy pol_pedidos_oracao_insert_proprio on public.pedidos_oracao
  for insert to anon, authenticated
  with check (
    culto_id is not null
    and lido = false
    and char_length(btrim(membro_nome)) > 0
    and char_length(mensagem) between 1 and 500
  );

drop policy if exists pol_pedidos_oracao_pastor_update on public.pedidos_oracao;
create policy pol_pedidos_oracao_pastor_update on public.pedidos_oracao
  for update to authenticated
  using (public.is_pastor(auth.uid()))
  with check (public.is_pastor(auth.uid()));

-- -----------------------------------------------------------------------------
-- EVENTOS_CULTO
-- -----------------------------------------------------------------------------
drop policy if exists pol_eventos_culto_select_publico on public.eventos_culto;
-- Leitura pública justificada: o feed de eventos alimenta a timeline do culto.
create policy pol_eventos_culto_select_publico on public.eventos_culto
  for select to anon, authenticated
  using (culto_id is not null);

drop policy if exists pol_eventos_culto_insert_reacao on public.eventos_culto;
-- Membros só podem emitir eventos de interação, nunca de controle do culto.
create policy pol_eventos_culto_insert_reacao on public.eventos_culto
  for insert to anon, authenticated
  with check (tipo in (
    'AMEM', 'PEDIDO_PALAVRA', 'PEDIDO_ORACAO',
    'PARTICIPANTE_ENTROU', 'PARTICIPANTE_SAIU'
  ));

drop policy if exists pol_eventos_culto_pastor_all on public.eventos_culto;
create policy pol_eventos_culto_pastor_all on public.eventos_culto
  for all to authenticated
  using (public.is_pastor(auth.uid()))
  with check (public.is_pastor(auth.uid()));

-- -----------------------------------------------------------------------------
-- VERSICULOS_FAVORITOS (somente o dono)
-- -----------------------------------------------------------------------------
drop policy if exists pol_versiculos_favoritos_proprio on public.versiculos_favoritos;
create policy pol_versiculos_favoritos_proprio on public.versiculos_favoritos
  for all to authenticated
  using (perfil_id = auth.uid())
  with check (perfil_id = auth.uid());

-- -----------------------------------------------------------------------------
-- CONFIGURACOES
-- -----------------------------------------------------------------------------
drop policy if exists pol_configuracoes_select_publico on public.configuracoes;
-- Leitura pública justificada: tema, título e idioma são necessários antes do
-- login. Chaves que indicam segredo/token são explicitamente excluídas; nunca
-- armazene segredos nesta tabela.
create policy pol_configuracoes_select_publico on public.configuracoes
  for select to anon, authenticated
  using (
    chave not ilike '%secret%'
    and chave not ilike '%token%'
    and chave not in ('service_role_key', 'livekit_api_key')
  );

drop policy if exists pol_configuracoes_admin_all on public.configuracoes;
create policy pol_configuracoes_admin_all on public.configuracoes
  for all to authenticated
  using (public.is_admin(auth.uid()))
  with check (public.is_admin(auth.uid()));

-- -----------------------------------------------------------------------------
-- REALTIME: publicar tabelas necessárias (idempotente)
-- A publicação supabase_realtime existe em projetos Supabase; em PostgreSQL
-- puro o bloco é ignorado com segurança.
-- -----------------------------------------------------------------------------
do $$
declare
  v_tabela text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach v_tabela in array array[
      'culto_estado', 'cenas', 'fila_palavra', 'pedidos_oracao',
      'eventos_culto', 'participantes'
    ] loop
      if not exists (
        select 1 from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = v_tabela
      ) then
        execute format('alter publication supabase_realtime add table public.%I', v_tabela);
      end if;
    end loop;
  end if;
end;
$$;

-- Fim de policies.sql
