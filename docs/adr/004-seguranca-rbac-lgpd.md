# ADR 004 — Segurança, Autenticação JWT/Argon2, RBAC, Anti-IDOR e LGPD

## Status
Aceita

## Contexto
A plataforma manipula dados pessoais sensíveis (CPF, renda mensal, documentos comprobatórios) e possui dois perfis distintos (`CLIENTE` e `ANALISTA`). É obrigatório impedir escalação de privilégio, acesso indevido a solicitações de terceiros (IDOR) e exposição desnecessária de dados pessoais (LGPD).

## Alternativas Consideradas
1. **Sessões stateful em memória/Redis + mascaramento apenas no frontend**: mascarar dados apenas no frontend é inseguro, pois os dados completos trafegam na rede e ficam expostos no DevTools.
2. **JWT Stateless (`@fastify/jwt`) + Hash Argon2id + Middleware RBAC + Verificação de Ownership + Presenters LGPD no Backend**: garante proteção na origem dos dados.

## Decisão
- **Senhas**: hash com `argon2id` (`argon2`).
- **Autenticação**: JWT assinado com segredo obrigatório em produção (`NODE_ENV=production` bloqueia segredo default).
- **RBAC e Anti-IDOR**: middlewares `authenticate` e `requireRole(...)` nas rotas, somados a `findAuthorizedCreditRequest` que valida `record.clientId === actor.id` para `CLIENTE` (retornando HTTP `403`).
- **LGPD**: `UserPresenter` e `CreditRequestPresenter` mascaram CPF (`***.456.789-**`) em perfis e listagens, mascaram renda em listagens (`R$ ***,**`), nunca expõem `passwordHash` e redigem headers `Authorization`/`Cookie` nos logs do Fastify.
- **Upload seguro**: validação de tipo MIME declarado + assinatura binária (magic bytes de PDF, JPEG e PNG), limite de 5MB e sanitização de nome contra path traversal/CRLF.

## Prós e Contras
**Prós:**
- Proteção efetiva contra IDOR, vazamento de PII e upload malicioso.
- Conformidade com o princípio da necessidade da LGPD diretamente no backend.

**Contras:**
- Tokens JWT stateless não são revogados instantaneamente antes da expiração sem uma blacklist adicional (aceitável para o MVP com expiração curta).
