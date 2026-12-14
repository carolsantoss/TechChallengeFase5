# ADR 001 — Stack Backend (Node.js 22 + Fastify + TypeScript) e Frontend (Vue 3 + Vite + Tailwind)

## Status
Aceita

## Contexto
O desafio "Libera Aí" exige uma plataforma Full Stack completa (MVP) para simulação, solicitação, análise e contratação de crédito bancário, com alta confiabilidade, tipagem estrita, documentação OpenAPI automatizada e entrega rápida em ambiente containerizado.

## Alternativas Consideradas
1. **Java (Spring Boot) + Angular**: robusta para sistemas corporativos, porém com maior verbosidade, tempo de inicialização mais lento e maior consumo de memória em containers gratuitos/econômicos de Cloud.
2. **Python (FastAPI) + React**: excelente ergonomia de API, mas exigiria duas linguagens distintas entre backend e frontend, reduzindo o reaproveitamento de contratos e padrões de tipagem.
3. **Node.js 22 + Fastify + Zod + Prisma + Vue 3 + TypeScript**: linguagem única (TypeScript strict) ponta a ponta, validação declarativa com Zod gerando OpenAPI automaticamente (`fastify-type-provider-zod` + `@fastify/swagger`) e reatividade enxuta no Vue 3 (Composition API + Pinia).

## Decisão
Adotar **Node.js 22 + TypeScript (strict) + Fastify + Zod + Prisma ORM** no backend, organizado em 4 camadas (`domain`, `application`, `infrastructure`, `presentation`), e **Vue 3 + Vite + TypeScript + Pinia + Tailwind CSS + Chart.js** no frontend.

## Prós e Contras
**Prós:**
- Unificação de linguagem (TypeScript) entre backend, frontend e testes (Vitest).
- Performance superior do Fastify e geração automática do Swagger (`/docs`) a partir dos schemas Zod.
- Camada de domínio pura, isolada de framework HTTP e ORM, facilitando testes unitários determinísticos.

**Contras:**
- Ecossistema Node.js exige disciplina na separação arquitetural para não acoplar regras de negócio às rotas HTTP.
- Necessidade de biblioteca dedicada (`decimal.js`) para aritmética financeira precisa, pois `number` em JS é IEEE-754 float64.
