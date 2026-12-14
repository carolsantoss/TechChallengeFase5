# ADR 005 — Armazenamento S3-Compatible (MinIO / Cloudflare R2) e Estratégia de Deploy

## Status
Aceita

## Contexto
Clientes precisam anexar documentos (identidade, comprovante de renda e complementares), e analistas precisam baixá-los com segurança. Armazenar arquivos no sistema de arquivos local do container impede escalabilidade horizontal e causa perda de arquivos em deploys efêmeros em Cloud (como Render/Railway).

## Alternativas Consideradas
1. **Armazenamento em disco local (`uploads/`)**: simples, mas incompatível com containers efêmeros em Cloud.
2. **Armazenamento em `BYTEA` no PostgreSQL**: infla o banco relacional e prejudica backups e performance.
3. **Protocolo S3 via `@aws-sdk/client-s3`**: usa **MinIO** localmente via Docker Compose e **Cloudflare R2** (ou AWS S3) em produção apenas trocando variáveis de ambiente (`MINIO_ENDPOINT`, credenciais e bucket).

## Decisão
Adotar a abstração `IStorageService` com implementação `S3StorageService` usando `@aws-sdk/client-s3`. Os arquivos são enviados e baixados por proxy autenticado no backend (sem expor URLs públicas do bucket). Em Cloud, o frontend estático (Nginx/Vercel) comunica-se com a API Fastify (Render/Railway), conectada ao PostgreSQL gerenciado e ao Cloudflare R2.

## Prós e Contras
**Prós:**
- Paridade total entre ambiente local (MinIO no Docker) e produção (Cloudflare R2 / S3).
- Controle de acesso rigoroso no download (exige JWT válido e verificação de dono ou analista).

**Contras:**
- Proxy de stream pelo backend consome banda da aplicação em arquivos grandes (mitigado pelo limite de 5MB por anexo).
