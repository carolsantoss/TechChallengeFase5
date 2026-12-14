# Arquitetura da Solução — Libera Aí

## Visão Geral de Componentes e Camadas

```mermaid
flowchart LR
  User["Cliente / Analista (Browser)"] -->|HTTPS / REST + JWT| FE["Frontend Vue 3 + Vite (Nginx / Vercel)"]
  FE -->|JSON / Multipart| Pres["Presentation (Fastify + Zod + Swagger)"]

  subgraph Backend["Backend Node.js 22 (Arquitetura em 4 Camadas)"]
    Pres --> App["Application (Use-Cases + Presenters LGPD)"]
    App --> Dom["Domain Puro (PriceCalculator, CpfValidator, StatusMachine, LgpdMasker)"]
    App --> Infra["Infrastructure (Prisma, Argon2, JWT, Cron 7d, S3 Adapter)"]
  end

  Infra -->|ACID SQL + Trigger Imutável| DB[("PostgreSQL 16")]
  Infra -->|S3 API PutObject/GetObject| Obj[("MinIO Local / Cloudflare R2")]
```

## Responsabilidades por Camada (Backend)
1. **Domain (`backend/src/domain/`)**: entidades, enums, erros de domínio e regras de negócio puras (zero dependência de Fastify ou Prisma).
2. **Application (`backend/src/application/`)**: casos de uso, interfaces de repositórios/serviços e Presenters com mascaramento LGPD.
3. **Infrastructure (`backend/src/infrastructure/`)**: repositórios Prisma com transações ACID, adaptador S3/MinIO, Argon2id e Cron Job de expiração em 7 dias.
4. **Presentation (`backend/src/presentation/`)**: rotas Fastify, validação Zod, OpenAPI (`/docs`), middlewares `authenticate` / `requireRole` e tratamento global de erros.
