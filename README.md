# BEAR CULTO LIVE

PWA de cultos ao vivo com áudio bidirecional, controle remoto de participantes e motor de cenas estilo OBS, simplificado para operação por pessoas sem conhecimento técnico.

**Identificador técnico:** `2dfce9de-de4b-57ae-a291-a170c20195cd`
**Deploy:** GitHub Pages · **Banco:** Supabase (Database + Realtime + RLS) · **Áudio:** LiveKit/WebRTC + Web Audio API

## 1. O que é

Três aplicações estáticas:
- `index.html` — PWA do membro ("rádio digital do culto" com tela sincronizada);
- `pastor.html` — mesa de controle do pastor (microfone, VU, cenas, fila, pedidos);
- `admin.html` — configuração, diagnóstico, Bíblia e backup.

Tudo funciona offline-first: interface, preferências, Bíblia importada e favoritos ficam no IndexedDB.

## 2. Requisitos

- Node.js 18+ (apenas para testes locais)
- Navegador com HTTPS (obrigatório para microfone)
- Projeto Supabase e conta LiveKit

## 3. Instalação

```bash
git clone https://github.com/bigfatalbear/bear-culto-live.git
cd bear-culto-live
cp .env.example .env
python -m http.server 4173
```

Abra `http://localhost:4173/index.html`. Em produção use HTTPS (GitHub Pages).

## 4. Configuração do Supabase

1. Projeto: `https://ichxiilizeysmroglrvj.supabase.co`
2. Em **SQL Editor**, execute na ordem: `database/schema.sql`, `database/functions.sql`, `database/policies.sql`, `database/seed.sql`.
3. Ative **Authentication → Sign In / Providers → Anonymous sign-ins**.
4. Em `admin.html`, informe a URL e a **publishable/anon key**. Nunca use `service_role`, `sb_secret_*` ou `sbp_*` no navegador.
5. Promova o pastor: `select public.promover_pastor('email-do-pastor');` (veja `docs/supabase.md`).

## 5. Configuração do LiveKit

Crie um endpoint server-side que receba `{ identity, name, role, room }` e devolva `{ token }` assinado com a chave do servidor. Informe em `admin.html` a URL `wss://` e a URL `https://` desse endpoint. O cliente nunca gera tokens privilegiados.

## 6. Deploy no GitHub Pages

Use `.github/workflows/deploy.yml` (push em `main` publica automáticamente). Alternativamente: **Settings → Pages → Deploy from a branch → main / (root)**.

## 7. Instalação das PWAs

Abra a página no Chrome/Edge e use o botão **Instalar aplicativo**. Manifests separados para membro e pastor.

## 8. Configuração do pastor

Abra `pastor.html`, ligue o microfone, escolha a cena e inicie o culto. O botão do microfone mostra ícone, texto e estado — nunca apenas cor.

## 9. Uso pelos membros

Informe o nome uma vez → teste o som → **Tocar para ouvir o culto**. Use os botões de participação, pedido de oração e Amém. A+/A- ajustam o texto.

## 10. Solução de problemas

Veja `docs/troubleshooting.md`. Erros técnicos são traduzidos para mensagens humanas com botão **Tentar novamente**.

## 11. Segurança

RLS em todas as tabelas; papéis membro/pastor/admin; nenhum segredo no frontend; `textContent` para dados de usuário; validação e limites de tamanho; logger sem tokens.

## 12. Banco de dados

`database/` contém schema, funções, políticas e seed idempotentes. Tabelas: igrejas, cultos, culto_estado, participantes, fila_palavra, pedidos_oracao, cenas, versiculos_favoritos, eventos_culto, configuracoes, perfis.

## 13. Backup

`admin.html → Backup` exporta/importa JSON e apaga dados locais. O backup do culto fica no Supabase.

## 14. Atualização

Atualize `CACHE_VERSION` em `sw.js` ao publicar mudanças para renovar o cache dos aparelhos.

## 15. Limitações conhecidas

- Cancelamento de eco depende do navegador/dispositivo; não é perfeito.
- Bíblia não é distribuída: importe uma tradução cuja licença permita redistribuição.
- IA é opcional e nunca controla microfone nem publica sem aprovação.
- LiveKit exige endpoint de token server-side; sem ele o áudio local funciona, mas a transmissão não.
