import fastifyCors from '@fastify/cors';
import fastifyHelmet from '@fastify/helmet';
import fastifyJwt from '@fastify/jwt';
import fastifyMultipart from '@fastify/multipart';
import fastifySwagger from '@fastify/swagger';
import fastifySwaggerUi from '@fastify/swagger-ui';
import Fastify, { type FastifyInstance } from 'fastify';
import {
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
} from 'fastify-type-provider-zod';
import type { IPasswordHasher } from '../application/interfaces/IPasswordHasher.js';
import type { IUserRepository } from '../application/interfaces/IUserRepository.js';
import { env } from '../infrastructure/config/env.js';
import { prisma } from '../infrastructure/database/prisma.js';
import { PrismaUserRepository } from '../infrastructure/repositories/PrismaUserRepository.js';
import { Argon2PasswordHasher } from '../infrastructure/security/Argon2PasswordHasher.js';
import { globalErrorHandler } from './http/errorHandler.js';
import { buildAuthRoutes } from './http/routes/auth.routes.js';

export interface AppDependencies {
  userRepository?: IUserRepository;
  passwordHasher?: IPasswordHasher;
}

export async function buildApp(deps: AppDependencies = {}): Promise<FastifyInstance> {
  const app = Fastify({
    logger: env.NODE_ENV !== 'test',
  });

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  app.setErrorHandler(globalErrorHandler);

  await app.register(fastifyHelmet, {
    contentSecurityPolicy: false,
  });

  await app.register(fastifyCors, {
    origin: env.CORS_ORIGIN === '*' ? true : env.CORS_ORIGIN.split(','),
    credentials: true,
  });

  await app.register(fastifyJwt, {
    secret: env.JWT_SECRET,
    sign: {
      expiresIn: env.JWT_EXPIRES_IN,
    },
  });

  await app.register(fastifyMultipart, {
    limits: {
      fileSize: 5 * 1024 * 1024, // 5MB
      files: 1,
    },
  });

  await app.register(fastifySwagger, {
    openapi: {
      info: {
        title: 'Libera Aí — API de Crédito Bancário',
        description: 'Plataforma de Solicitação e Análise de Crédito',
        version: '1.0.0',
      },
      components: {
        securitySchemes: {
          bearerAuth: {
            type: 'http',
            scheme: 'bearer',
            bearerFormat: 'JWT',
          },
        },
      },
    },
    transform: jsonSchemaTransform,
  });

  await app.register(fastifySwaggerUi, {
    routePrefix: '/docs',
  });

  app.get('/health', async () => {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
    };
  });

  const userRepository = deps.userRepository ?? new PrismaUserRepository(prisma);
  const passwordHasher = deps.passwordHasher ?? new Argon2PasswordHasher();

  await app.register(buildAuthRoutes({ userRepository, passwordHasher }), {
    prefix: '/api/auth',
  });

  return app;
}
