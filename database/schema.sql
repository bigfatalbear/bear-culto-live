-- =============================================================================
-- BEAR CULTO LIVE · schema do banco (PostgreSQL / Supabase)
-- Identificador técnico: 2dfce9de-de4b-57ae-a291-a170c20195cd
-- URL do projeto: https://ichxiilizeysmroglrvj.supabase.co
--
-- Arquivo IDEMPOTENTE: pode ser executado quantas vezes for necessário.
-- Ordem de execução: schema.sql -> functions.sql -> policies.sql -> seed.sql
-- NENHUMA credencial real aparece aqui. Chaves ficam apenas no cliente
-- (publishable key) ou no servidor de tokens LiveKit (secret).
-- =============================================================================

begin;

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. Igrejas (tenant raiz)
-- -----------------------------------------------------------------------------
create table if not exists public.igrejas (
  id          uuid primary key default gen_random_uuid(),
  nome        text not null check (char_length(btrim(nome)) > 0),
  slug        text not null unique check (slug ~ '^[a-z0-9-]+$'),
  ativo       boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists idx_igrejas_ativo on public.igrejas (ativo);
create index if not exists idx_igrejas_created_at on public.igrejas (created_at);
create index if not exists idx_igrejas_updated_at on public.igrejas (updated_at);

-- -----------------------------------------------------------------------------
-- 2. Perfis: espelho de auth.users, ligado a auth.uid()
--    papéis: membro | pastor | admin
-- -----------------------------------------------------------------------------
create table if not exists public.perfis (
  id          uuid primary key references auth.users (id) on delete cascade,
  igreja_id   uuid references public.igrejas (id) on delete set null,
  nome        text not null default 'Membro' check (char_length(btrim(nome)) > 0),
  role        text not null default 'membro' check (role in ('membro', 'pastor', 'admin')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists idx_perfis_igreja_id on public.perfis (igreja_id);
create index if not exists idx_perfis_role on public.perfis (role);
create index if not exists idx_perfis_updated_at on public.perfis (updated_at);

-- -----------------------------------------------------------------------------
-- 3. Cultos
-- -----------------------------------------------------------------------------
create table if not exists public.cultos (
  id          uuid primary key default gen_random_uuid(),
  igreja_id   uuid not null references public.igrejas (id) on delete cascade,
  titulo      text not null default 'Culto ao vivo',
  status      text not null default 'planejado'
                check (status in ('planejado', 'ao_vivo', 'pausado', 'encerrado')),
  iniciado_em timestamptz,
  encerrado_em timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists idx_cultos_igreja_status on public.cultos (igreja_id, status);
create index if not exists idx_cultos_status on public.cultos (status);
create index if not exists idx_cultos_created_at on public.cultos (created_at);
create index if not exists idx_cultos_updated_at on public.cultos (updated_at);

-- -----------------------------------------------------------------------------
-- 4. Estado do culto (documento único sincronizado em Realtime)
--    Observação: amens_count é um contador derivado necessário à RPC
--    incrementar_amem(); os eventos AMEM continuam sendo gravados em
--    eventos_culto para auditoria.
-- -----------------------------------------------------------------------------
create table if not exists public.culto_estado (
  id              uuid primary key default gen_random_uuid(),
  igreja_id       uuid not null references public.igrejas (id) on delete cascade,
  culto_id        uuid not null references public.cultos (id) on delete cascade,
  igreja_nome     text not null default '',
  titulo_culto    text not null default 'Culto ao vivo',
  cena_atual      text,
  orador_atual    text,
  versiculo_ref   text,
  versiculo_texto text,
  ao_vivo         boolean not null default false,
  ouvintes_count  integer not null default 0 check (ouvintes_count >= 0),
  amens_count     integer not null default 0 check (amens_count >= 0),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists idx_culto_estado_culto_id on public.culto_estado (culto_id);
create index if not exists idx_culto_estado_igreja_id on public.culto_estado (igreja_id);
create index if not exists idx_culto_estado_ao_vivo on public.culto_estado (ao_vivo);
create index if not exists idx_culto_estado_created_at on public.culto_estado (created_at);
create index if not exists idx_culto_estado_updated_at on public.culto_estado (updated_at);

-- -----------------------------------------------------------------------------
-- 5. Cenas (7 cenas padrão em seed.sql)
--    "codigo" (SCENE_01..SCENE_07) é estável; "id" é UUID como o restante.
-- -----------------------------------------------------------------------------
create table if not exists public.cenas (
  id          uuid primary key default gen_random_uuid(),
  igreja_id   uuid not null references public.igrejas (id) on delete cascade,
  codigo      text not null check (char_length(btrim(codigo)) > 0),
  nome        text not null check (char_length(btrim(nome)) > 0),
  tipo        text not null default 'custom'
                check (tipo in ('abertura', 'ao_vivo', 'versiculo', 'louvor',
                                'oracao', 'avisos', 'encerramento', 'custom')),
  conteudo    jsonb not null default '{}'::jsonb,
  ordem       integer not null default 0,
  transicao   text not null default 'FADE',
  duracao     integer not null default 400 check (duracao between 0 and 10000),
  ativo       boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint cenas_igreja_codigo_key unique (igreja_id, codigo)
);

create index if not exists idx_cenas_igreja_id on public.cenas (igreja_id);
create index if not exists idx_cenas_ordem on public.cenas (ordem);
create index if not exists idx_cenas_created_at on public.cenas (created_at);
create index if not exists idx_cenas_updated_at on public.cenas (updated_at);

-- -----------------------------------------------------------------------------
-- 6. Participantes (identidade LiveKit do usuário na chamada)
-- -----------------------------------------------------------------------------
create table if not exists public.participantes (
  id                    uuid primary key default gen_random_uuid(),
  culto_id              uuid not null references public.cultos (id) on delete cascade,
  nome                  text not null check (char_length(btrim(nome)) > 0),
  identidade_livekit    text,
  microfone_habilitado  boolean not null default false,
  conectado             boolean not null default true,
  ultima_atividade      timestamptz not null default now(),
  created_at            timestamptz not null default now(),
  constraint participantes_culto_identidade_key unique (culto_id, identidade_livekit)
);

create index if not exists idx_participantes_culto_id on public.participantes (culto_id);
create index if not exists idx_participantes_conectado on public.participantes (conectado);
create index if not exists idx_participantes_ultima_atividade on public.participantes (ultima_atividade);
create index if not exists idx_participantes_created_at on public.participantes (created_at);

-- -----------------------------------------------------------------------------
-- 7. Fila da palavra
-- -----------------------------------------------------------------------------
create table if not exists public.fila_palavra (
  id                  uuid primary key default gen_random_uuid(),
  culto_id            uuid not null references public.cultos (id) on delete cascade,
  participante_id     uuid references public.participantes (id) on delete set null,
  membro_nome         text not null check (char_length(btrim(membro_nome)) > 0),
  tipo_participacao   text not null default 'palavra'
                        check (tipo_participacao in ('palavra', 'louvor', 'testemunho', 'oracao', 'outro')),
  status              text not null default 'aguardando'
                        check (status in ('aguardando', 'no_ar', 'concluido', 'cancelado')),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index if not exists idx_fila_palavra_culto_id on public.fila_palavra (culto_id);
create index if not exists idx_fila_palavra_participante_id on public.fila_palavra (participante_id);
create index if not exists idx_fila_palavra_status on public.fila_palavra (status);
create index if not exists idx_fila_palavra_created_at on public.fila_palavra (created_at);
create index if not exists idx_fila_palavra_updated_at on public.fila_palavra (updated_at);

-- -----------------------------------------------------------------------------
-- 8. Pedidos de oração
-- -----------------------------------------------------------------------------
create table if not exists public.pedidos_oracao (
  id          uuid primary key default gen_random_uuid(),
  culto_id    uuid not null references public.cultos (id) on delete cascade,
  membro_nome text not null check (char_length(btrim(membro_nome)) > 0),
  mensagem    text not null check (char_length(mensagem) between 1 and 500),
  lido        boolean not null default false,
  arquivado   boolean not null default false,
  created_at  timestamptz not null default now()
);

create index if not exists idx_pedidos_oracao_culto_id on public.pedidos_oracao (culto_id);
create index if not exists idx_pedidos_oracao_lido on public.pedidos_oracao (lido);
create index if not exists idx_pedidos_oracao_created_at on public.pedidos_oracao (created_at);

-- -----------------------------------------------------------------------------
-- 9. Versículos favoritos (escopo por perfil)
-- -----------------------------------------------------------------------------
create table if not exists public.versiculos_favoritos (
  id          uuid primary key default gen_random_uuid(),
  perfil_id   uuid not null references public.perfis (id) on delete cascade,
  referencia  text not null check (char_length(btrim(referencia)) > 0),
  texto       text not null default '',
  created_at  timestamptz not null default now(),
  constraint versiculos_favoritos_perfil_ref_key unique (perfil_id, referencia)
);

create index if not exists idx_versiculos_favoritos_perfil_id on public.versiculos_favoritos (perfil_id);
create index if not exists idx_versiculos_favoritos_created_at on public.versiculos_favoritos (created_at);

-- -----------------------------------------------------------------------------
-- 10. Eventos do culto (trilha de auditoria + feed Realtime)
-- -----------------------------------------------------------------------------
create table if not exists public.eventos_culto (
  id          uuid primary key default gen_random_uuid(),
  culto_id    uuid not null references public.cultos (id) on delete cascade,
  tipo        text not null check (tipo in (
                'CULTO_INICIADO', 'CULTO_ENCERRADO', 'CENA_ALTERADA',
                'MICROFONE_LIGADO', 'MICROFONE_DESLIGADO',
                'PARTICIPANTE_ENTROU', 'PARTICIPANTE_SAIU',
                'PEDIDO_PALAVRA', 'PALAVRA_LIBERADA', 'PALAVRA_ENCERRADA',
                'PEDIDO_ORACAO', 'AMEM')),
  meta        jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

create index if not exists idx_eventos_culto_culto_id on public.eventos_culto (culto_id);
create index if not exists idx_eventos_culto_tipo on public.eventos_culto (tipo);
create index if not exists idx_eventos_culto_created_at on public.eventos_culto (created_at);

-- -----------------------------------------------------------------------------
-- 11. Configurações por igreja (somente valores públicos; nunca segredos)
-- -----------------------------------------------------------------------------
create table if not exists public.configuracoes (
  id          uuid primary key default gen_random_uuid(),
  igreja_id   uuid not null references public.igrejas (id) on delete cascade,
  chave       text not null check (char_length(btrim(chave)) > 0),
  valor       jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now(),
  constraint configuracoes_igreja_chave_key unique (igreja_id, chave)
);

create index if not exists idx_configuracoes_igreja_id on public.configuracoes (igreja_id);
create index if not exists idx_configuracoes_updated_at on public.configuracoes (updated_at);

commit;

-- Fim de schema.sql
