import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import type { ICreditRequestRepository } from '../../../application/interfaces/ICreditRequestRepository.js';
import type { IUserRepository } from '../../../application/interfaces/IUserRepository.js';
import {
  AcceptProposalUseCase,
  AddCreditRequestCommentUseCase,
  CancelCreditRequestUseCase,
  GetCreditRequestDetailUseCase,
  ListClientCreditRequestsUseCase,
  RejectProposalUseCase,
} from '../../../application/use-cases/credit/ClientCreditUseCases.js';
import { CreateCreditRequestUseCase } from '../../../application/use-cases/credit/CreateCreditRequestUseCase.js';
import { authenticate, requireRole } from '../middlewares/auth.js';
import {
  commentBodySchema,
  createCreditRequestBodySchema,
  idParamSchema,
  observationBodySchema,
  paginationQuerySchema,
} from '../schemas/credit.schemas.js';

export interface CreditRequestRoutesDeps {
  creditRequestRepository: ICreditRequestRepository;
  userRepository: IUserRepository;
}

export function buildCreditRequestRoutes(deps: CreditRequestRoutesDeps) {
  const createUseCase = new CreateCreditRequestUseCase(
    deps.creditRequestRepository,
    deps.userRepository,
  );
  const listMyUseCase = new ListClientCreditRequestsUseCase(deps.creditRequestRepository);
  const detailUseCase = new GetCreditRequestDetailUseCase(deps.creditRequestRepository);
  const commentUseCase = new AddCreditRequestCommentUseCase(
    deps.creditRequestRepository,
    deps.userRepository,
  );
  const cancelUseCase = new CancelCreditRequestUseCase(
    deps.creditRequestRepository,
    deps.userRepository,
  );
  const acceptUseCase = new AcceptProposalUseCase(
    deps.creditRequestRepository,
    deps.userRepository,
  );
  const rejectUseCase = new RejectProposalUseCase(
    deps.creditRequestRepository,
    deps.userRepository,
  );

  return async function creditRequestRoutes(app: FastifyInstance): Promise<void> {
    const typedApp = app.withTypeProvider<ZodTypeProvider>();

    typedApp.post('/', {
      preHandler: [authenticate, requireRole('CLIENTE')],
      schema: {
        tags: ['Solicitações de Crédito (Cliente)'],
        summary: 'Criar solicitação de crédito',
        security: [{ bearerAuth: [] }],
        body: createCreditRequestBodySchema,
      },
      handler: async (request, reply) => {
        const creditRequest = await createUseCase.execute({
          clientId: request.user.sub,
          ...request.body,
        });
        return reply.status(201).send({ creditRequest });
      },
    });

    typedApp.get('/my', {
      preHandler: [authenticate, requireRole('CLIENTE')],
      schema: {
        tags: ['Solicitações de Crédito (Cliente)'],
        summary: 'Listar solicitações do cliente autenticado',
        security: [{ bearerAuth: [] }],
        querystring: paginationQuerySchema,
      },
      handler: async (request, reply) => {
        const result = await listMyUseCase.execute({
          clientId: request.user.sub,
          page: request.query.page,
          limit: request.query.limit,
        });
        return reply.status(200).send(result);
      },
    });

    typedApp.get('/:id', {
      preHandler: [authenticate],
      schema: {
        tags: ['Solicitações de Crédito (Cliente)'],
        summary: 'Obter detalhes da solicitação (dono ou analista)',
        security: [{ bearerAuth: [] }],
        params: idParamSchema,
      },
      handler: async (request, reply) => {
        const creditRequest = await detailUseCase.execute({
          id: request.params.id,
          actorId: request.user.sub,
          actorRole: request.user.role,
        });
        return reply.status(200).send({ creditRequest });
      },
    });

    typedApp.post('/:id/comments', {
      preHandler: [authenticate],
      schema: {
        tags: ['Solicitações de Crédito (Cliente)'],
        summary: 'Adicionar comentário (responde pendência de documentação se cliente)',
        security: [{ bearerAuth: [] }],
        params: idParamSchema,
        body: commentBodySchema,
      },
      handler: async (request, reply) => {
        const creditRequest = await commentUseCase.execute({
          creditRequestId: request.params.id,
          actorId: request.user.sub,
          actorRole: request.user.role,
          content: request.body.content,
        });
        return reply.status(201).send({ creditRequest });
      },
    });

    typedApp.patch('/:id/cancel', {
      preHandler: [authenticate, requireRole('CLIENTE')],
      schema: {
        tags: ['Solicitações de Crédito (Cliente)'],
        summary: 'Cancelar solicitação antes da contratação',
        security: [{ bearerAuth: [] }],
        params: idParamSchema,
        body: observationBodySchema,
      },
      handler: async (request, reply) => {
        const creditRequest = await cancelUseCase.execute({
          creditRequestId: request.params.id,
          clientId: request.user.sub,
          observation: request.body.observation,
        });
        return reply.status(200).send({ creditRequest });
      },
    });

    typedApp.patch('/:id/proposal/accept', {
      preHandler: [authenticate, requireRole('CLIENTE')],
      schema: {
        tags: ['Solicitações de Crédito (Cliente)'],
        summary: 'Aceitar proposta aprovada dentro de 7 dias (contratação)',
        security: [{ bearerAuth: [] }],
        params: idParamSchema,
      },
      handler: async (request, reply) => {
        const creditRequest = await acceptUseCase.execute({
          creditRequestId: request.params.id,
          clientId: request.user.sub,
        });
        return reply.status(200).send({ creditRequest });
      },
    });

    typedApp.patch('/:id/proposal/reject', {
      preHandler: [authenticate, requireRole('CLIENTE')],
      schema: {
        tags: ['Solicitações de Crédito (Cliente)'],
        summary: 'Recusar proposta aprovada',
        security: [{ bearerAuth: [] }],
        params: idParamSchema,
        body: observationBodySchema,
      },
      handler: async (request, reply) => {
        const creditRequest = await rejectUseCase.execute({
          creditRequestId: request.params.id,
          clientId: request.user.sub,
          observation: request.body.observation,
        });
        return reply.status(200).send({ creditRequest });
      },
    });
  };
}
