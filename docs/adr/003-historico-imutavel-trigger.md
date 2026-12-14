# ADR 003 — Histórico Imutável de Status com Trigger SQL no PostgreSQL

## Status
Aceita

## Contexto
Em um setor regulado como o crédito bancário, cada transição de status da solicitação precisa ser auditável e à prova de adulteração: quem alterou, quando, de qual status para qual status e com qual observação. Apenas bloquear edição na API não protege contra alterações acidentais ou diretas no banco de dados.

## Alternativas Consideradas
1. **Apenas ausência de endpoints `PUT`/`DELETE` na API**: protege a camada HTTP, mas não impede alterações via scripts administrativos, bugs no ORM ou acesso direto ao banco.
2. **Event Sourcing completo**: poderoso, porém adiciona complexidade excessiva para o escopo de MVP do Hackathon.
3. **Tabela append-only (`status_history`) gravada em transação ACID + Trigger SQL `BEFORE UPDATE OR DELETE` no PostgreSQL**: defesa em profundidade com baixo custo de implementação.

## Decisão
Gravar cada mudança de status na tabela `status_history` dentro da mesma transação ACID (`prisma.$transaction`) da atualização da solicitação e criar a trigger SQL `trg_status_history_immutable` na migration inicial do PostgreSQL, lançando exceção em qualquer tentativa de `UPDATE` ou `DELETE`.

Além disso, a chave estrangeira `status_history.changed_by_id -> users.id` utiliza `ON DELETE RESTRICT` (migration `status_history_fk_restrict`): a exclusão física de usuários que participaram de transições de crédito **não é suportada**, garantindo que o histórico nunca sofra `SET NULL` implícito nem perca a referência de auditoria.

## Prós e Contras
**Prós:**
- Imutabilidade garantida no nível do SGBD, independentemente da camada de aplicação.
- Rastreabilidade completa para auditoria, incluindo transições automáticas atribuídas a `"Sistema"`.
- Zero impacto negativo na leitura (`SELECT`) e inserção (`INSERT`).

**Contras:**
- Seeds e testes automatizados que interagem com `status_history` devem ser idempotentes (não podem tentar `DELETE`/`TRUNCATE` simples na tabela sem desabilitar/recriar em ambiente de teste).
