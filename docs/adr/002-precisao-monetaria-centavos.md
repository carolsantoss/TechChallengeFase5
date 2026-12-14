# ADR 002 — Precisão Monetária com Centavos (`BIGINT`) e `decimal.js`

## Status
Aceita

## Contexto
Sistemas financeiros não podem sofrer erros de arredondamento binário de ponto flutuante (ex.: `0.1 + 0.2 === 0.30000000000000004`). Além disso, o cálculo da Tabela Price (`PMT = PV * i / (1 - (1 + i)^-n)`) e o limite exato de comprometimento de renda (`30%`) exigem precisão determinística.

## Alternativas Consideradas
1. **`FLOAT` / `DOUBLE PRECISION` no PostgreSQL e `number` puro em JS**: descartada imediatamente por perda de precisão em centavos e comparações de limiar (`30,00%` vs `30,01%`).
2. **`DECIMAL(15,2)` no banco para todos os valores**: válida, porém exige conversão constante de strings decimais no ORM e cuidados adicionais em somatórios.
3. **Armazenamento em centavos inteiros (`BIGINT`) no PostgreSQL + `decimal.js` para fórmulas e taxas (`DECIMAL(6,4)` / `DECIMAL(5,4)`)**: padrão amplamente usado em gateways de pagamento e cores bancários.

## Decisão
Armazenar todos os valores monetários em **centavos inteiros (`BIGINT`)** no PostgreSQL/Prisma, executar todos os cálculos da Tabela Price e de comprometimento de renda com **`decimal.js`** (`ROUND_HALF_UP`), e formatar para BRL (`R$ 1.234,56`) apenas na camada de apresentação do frontend.

## Prós e Contras
**Prós:**
- Elimina erros de ponto flutuante em somas, subtrações e agregações de dashboard.
- Cálculo exato do exemplo oficial (`R$ 10.000,00` a `2% a.m.` em `12x` = `94560` centavos / `R$ 945,60`).
- Verificação rigorosa do limite de 30% sem falsos positivos.

**Contras:**
- Requer atenção nos contratos da API para deixar explícito o sufixo `*Cents` nos campos monetários.
- No JavaScript/TypeScript, `BigInt` do Prisma precisa de conversão controlada para `number` na serialização JSON (segura até `Number.MAX_SAFE_INTEGER`, ~90 trilhões de centavos).
