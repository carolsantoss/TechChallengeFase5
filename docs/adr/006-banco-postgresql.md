# ADR 006 — Banco de Dados Relacional PostgreSQL 16

## Status
Aceita

## Contexto
O sistema "Libera Aí" exige integridade referencial forte entre usuários, solicitações de crédito, propostas, anexos, comentários e histórico de status. Além disso, operações financeiras demandam transações ACID, tipos numéricos exatos sem ponto flutuante e garantias no nível do banco para o histórico imutável de auditoria.

## Alternativas Consideradas
1. **MongoDB (NoSQL)**: flexível para documentos heterogêneos, mas menos adequado para relacionamentos fortemente normalizados, transações multi-tabela tradicionais e enforcement de imutabilidade via triggers SQL declarativas.
2. **MySQL 8**: banco relacional maduro, porém com suporte histórico mais limitado em triggers/DDL transacional e menor aderência aos recursos avançados de integridade e extensibilidade do PostgreSQL.
3. **PostgreSQL 16**: SGBD relacional ACID com `BIGINT` e `DECIMAL` nativos, triggers PL/pgSQL robustas e suporte de primeira classe no Prisma ORM.

## Decisão
Adotar **PostgreSQL 16** como banco de dados principal da aplicação, integrado via **Prisma ORM**.

Motivos principais:
- **Transações ACID**: atualização do status da solicitação, criação de proposta/comentário e gravação em `status_history` ocorrem atomicamente em `prisma.$transaction`.
- **Tipos nativos exatos**: `BIGINT` para valores monetários em centavos e `DECIMAL(6,4)` / `DECIMAL(5,4)` para taxas de juros e comprometimento de renda.
- **Trigger SQL de imutabilidade**: função PL/pgSQL `prevent_status_history_mutation` e trigger `trg_status_history_immutable` bloqueando `UPDATE` e `DELETE` em `status_history`, combinadas com `ON DELETE RESTRICT` nas chaves estrangeiras.
- **Integração com Prisma**: migrations versionadas, enums nativos e tipagem estrita gerada automaticamente.

## Prós e Contras
**Prós:**
- Forte garantia de consistência e integridade referencial em fluxos financeiros.
- Imutabilidade auditável protegida diretamente no SGBD.
- Excelente disponibilidade em provedores Cloud gerenciados (Render, Railway, Neon, Supabase).

**Contras:**
- Exige gerenciamento de migrations (`prisma migrate deploy`) a cada alteração de schema.
- Escala horizontal de escrita mais complexa que bancos NoSQL distribuídos (não é gargalo para o volume do MVP).
