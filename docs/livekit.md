# LiveKit

## Separação de responsabilidades

- **Identidade**: gerada localmente (`bcl-<uuid>`) ou `pastor-<uuid>`.
- **Permissão**: papel `member` ou `pastor` enviado ao endpoint de token.
- **Token**: gerado somente no servidor, com a chave secreta do LiveKit.
- **Sala**: `config.serviceTitle`.

## Endpoint de token

O frontend faz:

```http
POST https://seu-endpoint-seguro/token
Content-Type: application/json

{ "identity": "bcl-...", "name": "João", "role": "member", "room": "Culto ao vivo" }
```

Resposta: `{ "token": "<jwt>" }`.

Nunca exponha a chave secreta do LiveKit no navegador. Não há fallback que gere tokens no cliente.

## Comportamento sem configuração

Se URL/endpoint não estiverem preenchidos em `admin.html`, o app informa honestamente que a transmissão não está configurada; microfone local, VU e teste de som continuam funcionando.
