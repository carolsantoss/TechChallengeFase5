import { z } from 'zod';

const DEFAULT_DEV_JWT_SECRET = 'dev-secret-change-in-production-libera-ai';

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(3333),
    CORS_ORIGIN: z.string().default('http://localhost:5173'),
    DATABASE_URL: z
      .string()
      .default('postgresql://libera_ai:libera_ai_secret@localhost:5432/libera_ai_db?schema=public'),
    JWT_SECRET: z.string().min(16).default(DEFAULT_DEV_JWT_SECRET),
    JWT_EXPIRES_IN: z.string().default('1d'),
    MINIO_ENDPOINT: z.string().default('http://localhost:9000'),
    MINIO_REGION: z.string().default('us-east-1'),
    MINIO_ACCESS_KEY: z.string().default('minioadmin'),
    MINIO_SECRET_KEY: z.string().default('minioadmin_secret'),
    MINIO_BUCKET: z.string().default('libera-ai-attachments'),
    MINIO_FORCE_PATH_STYLE: z
      .string()
      .transform((v) => v !== 'false')
      .default('true'),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === 'production' && data.JWT_SECRET === DEFAULT_DEV_JWT_SECRET) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_SECRET'],
        message: 'JWT_SECRET must be explicitly configured in production',
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

export const env: Env = envSchema.parse(process.env);
