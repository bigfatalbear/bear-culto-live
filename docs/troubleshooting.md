# Solução de problemas

| Sintoma | Causa | Correção |
|---|---|---|
| "Não conseguimos conectar ao culto" | Internet/LiveKit/token | Verifique conexão e configuração em `admin.html`; toque em Tentar novamente |
| Microfone não aparece | Permissão negada | Permita microfone no navegador e toque em Atualizar microfones |
| Sem som no membro | Autoplay bloqueado | Toque em "TOCAR PARA OUVER O CULTO" (gesto do usuário) |
| "⚠ SEM INTERNET" | Offline | Interface e preferências continuam locais; reconexão é automática |
| Cena não atualiza | Realtime desconectado | O app reconecta; se persistir, recarregue a página |
| Tela apaga | Wake Lock indisponível | Use "Manter tela ligada" e desative o bloqueio automático do aparelho |
| Bíblia vazia | Nenhuma tradução importada | Importe um `.json` licenciado em `admin.html → Bíblia` |
| Erro de RLS | Perfil sem papel/política | Verifique `public.perfis` e execute novamente `policies.sql` |
