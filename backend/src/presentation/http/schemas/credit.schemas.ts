import { z } from 'zod';

export const creditModalitySchema = z.enum([
  'EMPRESTIMO_PESSOAL',
  'CREDITO_CONSIGNADO',
  'FINANCIAMENTO_VEICULO',
  'AUMENTO_LIMITE_CARTAO',
  'CAPITAL_GIRO_MEI',
  'CREDITO_GARANTIA_IMOVEL',
  'ANTECIPACAO_FGTS',
]);

export const riskLevelSchema = z.enum(['BAIXO', 'MEDIO', 'ALTO']);

export const creditStatusSchema = z.enum([
  'SOLICITADA',
  'EM_ANALISE',
  'PENDENTE_DOCUMENTACAO',
  'APROVADA',
  'REPROVADA',
  'CONTRATADA',
  'CANCELADA',
]);

export const idParamSchema = z.object({
  id: z.string().uuid(),
});

export const simulationBodySchema = z.object({
  modality: creditModalitySchema,
  requestedAmountCents: z.number().int().positive(),
  installments: z.number().int().min(1).max(360),
  monthlyIncomeCents: z.number().int().positive(),
});

export const simulationResponseSchema = z.object({
  modality: creditModalitySchema,
  requestedAmountCents: z.number(),
  installments: z.number(),
  monthlyIncomeCents: z.number(),
  monthlyInterestRate: z.number(),
  installmentCents: z.number(),
  totalCostCents: z.number(),
  totalInterestCents: z.number(),
  incomeCommitmentRatio: z.number(),
  incomeCommitmentAlert: z.boolean(),
});

export const createCreditRequestBodySchema = z.object({
  modality: creditModalitySchema,
  purpose: z.string().trim().min(3).max(500),
  requestedAmountCents: z.number().int().positive(),
  installments: z.number().int().min(1).max(360),
  monthlyIncomeCents: z.number().int().positive(),
});

export const observationBodySchema = z.object({
  observation: z.string().trim().min(1, 'Observação é obrigatória').max(1000),
});

export const commentBodySchema = z.object({
  content: z.string().trim().min(1, 'Comentário é obrigatório').max(2000),
});

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const analystListQuerySchema = paginationQuerySchema.extend({
  modality: creditModalitySchema.optional(),
  status: creditStatusSchema.optional(),
  riskLevel: riskLevelSchema.optional(),
  minAmountCents: z.coerce.number().int().nonnegative().optional(),
  maxAmountCents: z.coerce.number().int().positive().optional(),
  incomeAlert: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

export const classifyRiskBodySchema = z.object({
  riskLevel: riskLevelSchema,
});

export const approveBodySchema = z.object({
  approvedAmountCents: z.number().int().positive(),
  monthlyInterestRate: z.number().min(0).max(1),
  installments: z.number().int().min(1).max(360),
  observation: z.string().trim().max(1000).optional(),
});

export const rejectBodySchema = z.object({
  rejectionReason: z.string().trim().min(1, 'Motivo da reprovação é obrigatório').max(1000),
});
