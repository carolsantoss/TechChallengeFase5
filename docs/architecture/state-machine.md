# Máquina de Estados da Solicitação de Crédito

```mermaid
stateDiagram-v2
  [*] --> SOLICITADA: Cliente cria solicitação

  SOLICITADA --> EM_ANALISE: Analista assume análise
  SOLICITADA --> CANCELADA: Cliente cancela (obs obrigatória)

  EM_ANALISE --> PENDENTE_DOCUMENTACAO: Analista pede documentos
  EM_ANALISE --> APROVADA: Analista aprova proposta (+7 dias)
  EM_ANALISE --> REPROVADA: Analista reprova (motivo obrigatório)
  EM_ANALISE --> CANCELADA: Cliente cancela (obs obrigatória)

  PENDENTE_DOCUMENTACAO --> EM_ANALISE: Cliente responde / reenvia doc
  PENDENTE_DOCUMENTACAO --> CANCELADA: Cliente cancela (obs obrigatória)

  APROVADA --> CONTRATADA: Cliente aceita em até 7 dias
  APROVADA --> CANCELADA: Cliente recusa ou expira em 7 dias (Sistema)

  CONTRATADA --> [*]
  REPROVADA --> [*]
  CANCELADA --> [*]
```

## Regras de Transição (`StatusMachine.ts`)
- **Estados finais**: `CONTRATADA`, `REPROVADA` e `CANCELADA` não aceitam nenhuma transição posterior (HTTP `422 INVALID_STATUS_TRANSITION`).
- **Observação obrigatória**: qualquer transição para `REPROVADA` ou `CANCELADA` exige `observation` não vazia (HTTP `422 OBSERVATION_REQUIRED`).
- **Histórico Imutável**: toda transição grava um registro em `status_history` protegido por trigger SQL `BEFORE UPDATE OR DELETE`.
