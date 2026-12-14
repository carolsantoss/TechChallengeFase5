import { z } from 'zod';

export const publicUserSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  cpf: z.string(),
  email: z.string().email(),
  role: z.enum(['CLIENTE', 'ANALISTA']),
  createdAt: z.string(),
});

export const errorResponseSchema = z.object({
  statusCode: z.number(),
  code: z.string(),
  message: z.string(),
});

export const registerBodySchema = z.object({
  name: z.string().trim().min(3, 'Nome deve ter ao menos 3 caracteres').max(120),
  cpf: z.string().trim().min(11, 'CPF inválido').max(14),
  email: z.string().trim().email('E-mail inválido'),
  password: z.string().min(8, 'Senha deve ter ao menos 8 caracteres').max(100),
});

export const registerResponseSchema = z.object({
  user: publicUserSchema,
});

export const loginBodySchema = z.object({
  email: z.string().trim().email('E-mail inválido'),
  password: z.string().min(1, 'Senha é obrigatória'),
});

export const loginResponseSchema = z.object({
  accessToken: z.string(),
  tokenType: z.literal('Bearer'),
  user: publicUserSchema,
});

export const meResponseSchema = z.object({
  user: publicUserSchema,
});
