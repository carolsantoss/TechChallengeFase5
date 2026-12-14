import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import type { IPasswordHasher } from '../../../application/interfaces/IPasswordHasher.js';
import type { IUserRepository } from '../../../application/interfaces/IUserRepository.js';
import { AuthenticateUserUseCase } from '../../../application/use-cases/auth/AuthenticateUserUseCase.js';
import { GetAuthenticatedUserUseCase } from '../../../application/use-cases/auth/GetAuthenticatedUserUseCase.js';
import { RegisterUserUseCase } from '../../../application/use-cases/auth/RegisterUserUseCase.js';
import { authenticate } from '../middlewares/auth.js';
import {
  errorResponseSchema,
  loginBodySchema,
  loginResponseSchema,
  meResponseSchema,
  registerBodySchema,
  registerResponseSchema,
} from '../schemas/auth.schemas.js';

export interface AuthRoutesDeps {
  userRepository: IUserRepository;
  passwordHasher: IPasswordHasher;
}

export function buildAuthRoutes(deps: AuthRoutesDeps) {
  const registerUseCase = new RegisterUserUseCase(deps.userRepository, deps.passwordHasher);
  const authenticateUseCase = new AuthenticateUserUseCase(
    deps.userRepository,
    deps.passwordHasher,
  );
  const getMeUseCase = new GetAuthenticatedUserUseCase(deps.userRepository);

  return async function authRoutes(app: FastifyInstance): Promise<void> {
    const typedApp = app.withTypeProvider<ZodTypeProvider>();

    typedApp.post('/register', {
      schema: {
        tags: ['Autenticação'],
        summary: 'Cadastrar novo cliente',
        body: registerBodySchema,
        response: {
          201: registerResponseSchema,
          400: errorResponseSchema,
          409: errorResponseSchema,
          422: errorResponseSchema,
        },
      },
      handler: async (request, reply) => {
        const user = await registerUseCase.execute(request.body);
        return reply.status(201).send({ user });
      },
    });

    typedApp.post('/login', {
      schema: {
        tags: ['Autenticação'],
        summary: 'Autenticar usuário e obter JWT',
        body: loginBodySchema,
        response: {
          200: loginResponseSchema,
          400: errorResponseSchema,
          401: errorResponseSchema,
        },
      },
      handler: async (request, reply) => {
        const result = await authenticateUseCase.execute(request.body);
        const accessToken = await reply.jwtSign(result.tokenSubject);
        return reply.status(200).send({
          accessToken,
          tokenType: 'Bearer' as const,
          user: result.user,
        });
      },
    });

    typedApp.get('/me', {
      preHandler: [authenticate],
      schema: {
        tags: ['Autenticação'],
        summary: 'Obter perfil do usuário autenticado',
        security: [{ bearerAuth: [] }],
        response: {
          200: meResponseSchema,
          401: errorResponseSchema,
          404: errorResponseSchema,
        },
      },
      handler: async (request, reply) => {
        const user = await getMeUseCase.execute(request.user.sub);
        return reply.status(200).send({ user });
      },
    });
  };
}
