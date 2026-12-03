# Arquitetura — BEAR CULTO LIVE

```
Supabase (DB + Realtime + RLS)  ←→  PWA Membro (index.html)
            ↑                         ↑ WebRTC/LiveKit
            └──────────→ PWA Pastor (pastor.html)
                              ↑
                         admin.html
```

## Módulos

- `js/core` — config, estado (máquinas APP/MIC/PART), logger, erros, router, bootstrap.
- `js/db` — IndexedDB local-first e Bíblia/offline.
- `js/supabase` — cliente (somente publishable key), Realtime com backoff, CRUD, auth.
- `js/audio` — Web Audio (mic, VU, mute, teste), LiveKit, diagnóstico.
- `js/scenes` — motor estilo OBS, cenas, transições, renderer seguro (textContent).
- `js/member`, `js/pastor`, `js/admin` — interfaces.
- `js/pwa` — instalação, Wake Lock, monitor offline.
- `sw.js` — Cache First para estáticos; Network First para estado/config; nunca cacheia credenciais.

## Estado

Servidor é fonte de verdade. `updated_at` resolve conflitos. Realtime usa backoff 1,2,4,8,16,30 s e recupera estado completo após reconectar.

## Segurança

RLS com papéis derivados de `perfis.role`. Nenhuma chave privada no navegador. Dados de usuário nunca entram em `innerHTML`.
