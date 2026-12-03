# Supabase

## Projeto

URL: `https://ichxiilizeysmroglrvj.supabase.co`

## Ordem dos SQL

```bash
database/schema.sql
database/functions.sql
database/policies.sql
database/seed.sql
```

Todos são idempotentes. O seed cria a igreja, o culto, o estado e as 7 cenas com IDs estáveis.

## Chaves

Somente a **publishable/anon key** vai no navegador (campo em `admin.html`). Nunca use `service_role`, `sb_secret_*` ou `sbp_*` no frontend.

## Auth

Ative **Anonymous sign-ins**. Cada aparelho recebe um `auth.uid()` anônimo. O papel vem de `public.perfis.role`.

Promover pastor:

```sql
select public.promover_pastor('pastor@igreja.com');
```

(Se a função não existir, insira/atualize `public.perfis` com `role = 'pastor'` para o uid do usuário.)

## Realtime

Tabelas publicadas: `culto_estado`, `cenas`, `fila_palavra`, `pedidos_oracao`, `eventos_culto`. O cliente reconecta com backoff exponencial e recarrega o estado completo.
