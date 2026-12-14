# Libera Aí — Plataforma de Solicitação e Análise de Crédito

Plataforma Full Stack (MVP) para simulação, solicitação, análise, aprovação e contratação de crédito bancário com rastreabilidade completa, histórico imutável e conformidade LGPD.

## Visão Geral e Funcionalidades

- **Simulador Tabela Price** (`PMT = PV * i / (1 - (1 + i)^-n)`): cálculo preciso em centavos (`BigInt` + `decimal.js`) com alerta automático de comprometimento de renda acima de **30%**.
- **Portal do Cliente**: cadastro com validação de CPF, criação de solicitação multi-modalidade, upload de comprovantes (PDF/JPG/PNG até 5MB com verificação de magic bytes), resposta a pendências, aceite/recusa de proposta (validade de 7 dias) e cancelamento auditável.
- **Portal do Analista**: fila filtrável com mascaramento LGPD (`***.456.789-**`), atribuição de responsável, classificação de risco (`BAIXO`, `MEDIO`, `ALTO`), solicitação de documentação complementar, registro de proposta/reprovação e **Dashboard Gerencial** com KPIs e gráficos (`Chart.js`).
- **Auditoria Imutável**: todas as transições de status são gravadas em `status_history` na mesma transação ACID e protegidas por **Trigger SQL** no PostgreSQL contra `UPDATE` e `DELETE`.

## Arquitetura e Documentação Técnica

- **Diagramas Mermaid**:
  - [Arquitetura em 4 Camadas e Componentes](docs/architecture/architecture.md)
  - [Modelo Relacional (ERD)](docs/architecture/erd.md)
  - [Máquina de Estados](docs/architecture/state-machine.md)
- **ADRs (Architecture Decision Records)**:
  - [ADR 001 — Stack TypeScript, Fastify e Vue 3](docs/adr/001-stack-typescript-vue.md)
  - [ADR 002 — Precisão Monetária em Centavos e decimal.js](docs/adr/002-precisao-monetaria-centavos.md)
  - [ADR 003 — Histórico Imutável com Trigger SQL](docs/adr/003-historico-imutavel-trigger.md)
  - [ADR 004 — Segurança JWT, RBAC, Anti-IDOR e LGPD](docs/adr/004-seguranca-rbac-lgpd.md)
  - [ADR 005 — Storage S3-Compatible (MinIO / R2) e Deploy Cloud](docs/adr/005-storage-e-deploy-cloud.md)
  - [ADR 006 — Banco de Dados Relacional PostgreSQL 16](docs/adr/006-banco-postgresql.md)

## Como Rodar Localmente com Docker

Suba toda a stack (`postgres`, `minio`, `minio-init`, `backend` com migrations automáticas e `frontend` Nginx) com um único comando:

```bash
docker compose up --build -d
```

Opcionalmente, popule o banco com os dados realistas de demonstração (idempotente):

```bash
docker compose exec backend npm run prisma:seed
```

### URLs Locais

| Serviço | URL |
|---|---|
| **Frontend (Aplicação Web)** | http://localhost:5173 |
| **Backend API (Healthcheck)** | http://localhost:3333/health |
| **Swagger / OpenAPI** | http://localhost:3333/docs |
| **MinIO Console** | http://localhost:9001 |

### Usuários de Teste (Seed)

| Perfil | E-mail | Senha |
|---|---|---|
| **Cliente** | `cliente@liberaai.com` | `Cliente@123` |
| **Analista** | `analista@liberaai.com` | `Analista@123` |

## Como Rodar os Testes

### Backend (Unitários + Integração)
```bash
cd backend
npm install
npm run typecheck
npm run build
npm test
```
*(Com PostgreSQL ativo e migrations aplicadas, execute `RUN_PG_TRIGGER_TESTS=true npm test` para incluir o teste de trigger SQL diretamente no banco.)*

### Frontend (Typecheck + Build + Testes)
```bash
cd frontend
npm install
npm run typecheck
npm run build
npm test
```

## LGPD e Proteção de Dados

- **Listagens e Perfis**: `UserPresenter` e `CreditRequestPresenter.toSummary` mascaram o CPF (`***.456.789-**`) e a renda mensal (`R$ ***,**`), além de nunca exporem `passwordHash`.
- **Detalhe da Solicitação (`toDetail`)**: o campo `monthlyIncomeCents` é retornado em claro apenas na visualização individual autorizada (exclusivamente para o cliente dono da solicitação ou para um `ANALISTA`), pois o analista necessita do valor exato para conferir o comprometimento de renda de 30% durante a decisão de crédito.

## Limitações Conhecidas (MVP)

- **Atribuição de Analista**: o endpoint `PATCH /api/analyst/credit-requests/:id/assign` atribui a solicitação ao próprio analista autenticado (não há delegação direta para outro analista na interface).
- **Atualização de Status**: não existe endpoint genérico de troca de status; todas as transições ocorrem por ações de negócio explícitas (`assign`, `request-documents`, `approve`, `reject`, `cancel`, `proposal/accept`, `proposal/reject`) validadas pela `StatusMachine`.
- **Exclusão de Usuários**: usuários que participaram de alterações em `status_history` não podem ser excluídos fisicamente (`ON DELETE RESTRICT`) para preservar a integridade da trilha de auditoria.

## Guia Objetivo de Deploy em Cloud

1. **Banco de Dados (PostgreSQL 16)**: provisione um banco PostgreSQL no **Render**, **Railway** ou **Neon** e copie a `DATABASE_URL`.
2. **Object Storage (Cloudflare R2 / AWS S3)**: crie um bucket privado no **Cloudflare R2** e gere Access Key + Secret Key + Endpoint S3.
3. **Backend (Render / Railway)**:
   - Aponte para o diretório `backend/` utilizando o `Dockerfile`.
   - Configure as variáveis: `NODE_ENV=production`, `DATABASE_URL`, `JWT_SECRET` (chave forte exclusiva), `CORS_ORIGIN` (URL do frontend na Vercel), `MINIO_ENDPOINT`, `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY`, `MINIO_BUCKET`, `MINIO_REGION=auto`, `MINIO_FORCE_PATH_STYLE=true`.
   - O container executa `npx prisma migrate deploy` automaticamente na inicialização.
4. **Frontend (Vercel)**:
   - Aponte o projeto na **Vercel** para o diretório `frontend/` (Framework Preset: Vite).
   - Configure `VITE_API_URL` apontando para a URL pública do backend no Render/Railway.
