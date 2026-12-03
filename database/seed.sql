-- =============================================================================
-- BEAR CULTO LIVE · dados iniciais (seed idempotente)
-- Executar POR ÚLTIMO (depois de schema.sql, functions.sql, policies.sql).
-- Nenhuma credencial real: somente nomes, textos e configurações públicas.
-- =============================================================================

begin;

-- IDs fixos e estáveis para que o seed possa ser repetido sem duplicatas.
-- Igreja:  2dfce9de-0000-4000-8000-000000000001
-- Culto:   2dfce9de-0000-4000-8000-000000000002
-- Estado:  2dfce9de-0000-4000-8000-000000000003
-- Cenas:   2dfce9de-0000-4000-8000-000000000101 .. 0107

insert into public.igrejas (id, nome, slug, ativo)
values ('2dfce9de-0000-4000-8000-000000000001', 'Igreja BEAR', 'bear-culto-live', true)
on conflict (id) do update set nome = excluded.nome, updated_at = now();

insert into public.cultos (id, igreja_id, titulo, status)
values (
  '2dfce9de-0000-4000-8000-000000000002',
  '2dfce9de-0000-4000-8000-000000000001',
  'Culto ao vivo',
  'planejado'
)
on conflict (id) do update set titulo = excluded.titulo, updated_at = now();

insert into public.culto_estado (
  id, igreja_id, culto_id, igreja_nome, titulo_culto,
  cena_atual, orador_atual, versiculo_ref, versiculo_texto,
  ao_vivo, ouvintes_count, amens_count
)
values (
  '2dfce9de-0000-4000-8000-000000000003',
  '2dfce9de-0000-4000-8000-000000000001',
  '2dfce9de-0000-4000-8000-000000000002',
  'Igreja BEAR',
  'Culto ao vivo',
  'SCENE_01',
  null,
  null,
  null,
  false,
  0,
  0
)
on conflict (id) do nothing;

-- -----------------------------------------------------------------------------
-- 7 cenas padrão: ABERTURA, AO VIVO, VERSÍCULO, LOUVOR, ORAÇÃO, AVISOS,
-- ENCERRAMENTO. "codigo" espelha os IDs usados no frontend (SCENE_01..07).
-- -----------------------------------------------------------------------------
insert into public.cenas (
  id, igreja_id, codigo, nome, tipo, conteudo, ordem, transicao, duracao, ativo
)
values
  ('2dfce9de-0000-4000-8000-000000000101', '2dfce9de-0000-4000-8000-000000000001',
   'SCENE_01', 'ABERTURA', 'abertura', '{"titulo":"Bem-vindo ao culto"}'::jsonb,
   1, 'FADE', 400, false),
  ('2dfce9de-0000-4000-8000-000000000102', '2dfce9de-0000-4000-8000-000000000001',
   'SCENE_02', 'AO VIVO', 'ao_vivo', '{"titulo":"Culto ao vivo"}'::jsonb,
   2, 'FADE', 400, false),
  ('2dfce9de-0000-4000-8000-000000000103', '2dfce9de-0000-4000-8000-000000000001',
   'SCENE_03', 'VERSÍCULO', 'versiculo',
   '{"titulo":"Palavra de Deus","referencia":"","texto":""}'::jsonb,
   3, 'FADE', 400, false),
  ('2dfce9de-0000-4000-8000-000000000104', '2dfce9de-0000-4000-8000-000000000001',
   'SCENE_04', 'LOUVOR', 'louvor', '{"titulo":"Louvor"}'::jsonb,
   4, 'SLIDE_UP', 400, false),
  ('2dfce9de-0000-4000-8000-000000000105', '2dfce9de-0000-4000-8000-000000000001',
   'SCENE_05', 'ORAÇÃO', 'oracao', '{"titulo":"Oração"}'::jsonb,
   5, 'FADE', 400, false),
  ('2dfce9de-0000-4000-8000-000000000106', '2dfce9de-0000-4000-8000-000000000001',
   'SCENE_06', 'AVISOS', 'avisos', '{"titulo":"Avisos"}'::jsonb,
   6, 'FADE', 400, false),
  ('2dfce9de-0000-4000-8000-000000000107', '2dfce9de-0000-4000-8000-000000000001',
   'SCENE_07', 'ENCERRAMENTO', 'encerramento', '{"titulo":"Deus abençoe você"}'::jsonb,
   7, 'FADE', 400, false)
on conflict (id) do update set
  nome = excluded.nome,
  tipo = excluded.tipo,
  conteudo = excluded.conteudo,
  ordem = excluded.ordem,
  transicao = excluded.transicao,
  duracao = excluded.duracao,
  updated_at = now();
-- "ativo" não é sobrescrito: a cena ativa escolhida pelo pastor é preservada.

-- -----------------------------------------------------------------------------
-- Configurações públicas (sem segredos)
-- -----------------------------------------------------------------------------
insert into public.configuracoes (igreja_id, chave, valor)
values
  ('2dfce9de-0000-4000-8000-000000000001', 'church_name',      '"Igreja BEAR"'::jsonb),
  ('2dfce9de-0000-4000-8000-000000000001', 'service_title',    '"Culto ao vivo"'::jsonb),
  ('2dfce9de-0000-4000-8000-000000000001', 'language',         '"pt-BR"'::jsonb),
  ('2dfce9de-0000-4000-8000-000000000001', 'theme',            '"light"'::jsonb),
  ('2dfce9de-0000-4000-8000-000000000001', 'primary_color',    '"#1E3A8A"'::jsonb),
  ('2dfce9de-0000-4000-8000-000000000001', 'transition_ms',    '400'::jsonb),
  ('2dfce9de-0000-4000-8000-000000000001', 'default_volume',   '0.8'::jsonb),
  ('2dfce9de-0000-4000-8000-000000000001', 'verse_font_scale', '1'::jsonb),
  ('2dfce9de-0000-4000-8000-000000000001', 'ai_enabled',       'false'::jsonb)
on conflict (igreja_id, chave) do nothing;

commit;

-- Fim de seed.sql
