# Instalação

## Local

```bash
git clone https://github.com/bigfatalbear/bear-culto-live.git
cd bear-culto-live
python -m http.server 4173
```

Abra `http://localhost:4173/index.html`. Não abra `file://` — módulos ES e service worker exigem HTTP.

## Testes

```bash
npm test
npm run check
```

## Produção

Publicar em GitHub Pages via workflow ou branch `main`/(root). HTTPS é obrigatório para microfone e service worker.

## Configuração inicial

1. Execute os SQL em `database/` (ordem: schema, functions, policies, seed).
2. Ative Anonymous sign-ins no Supabase Auth.
3. Abra `admin.html` e preencha Supabase, LiveKit e identidade da igreja.
4. Promova o pastor no banco.
