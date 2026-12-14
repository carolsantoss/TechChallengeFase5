import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import type { ICreditRequestRepository } from '../../../application/interfaces/ICreditRequestRepository.js';
import type { IUserRepository } from '../../../application/interfaces/IUserRepository.js';
import {
  ApproveCreditRequestUseCase,
  AssignAnalystUseCase,
  ClassifyRiskUseCase,
  GetAnalystDashboardUseCase,
  ListAnalystCreditRequestsUseCase,
  RejectCreditRequestUseCase,
  RequestDocumentsUseCase,
} from '../../../application/use-cases/credit/AnalystCreditUseCases.js';
import { authenticate, requireRole } from '../middlewares/auth.js';
import {
  analystListQuerySchema,
  approveBodySchema,
  classifyRiskBodySchema,
  idParamSchema,
  observationBodySchema,
  rejectBodySchema,
} from '../schemas/credit.schemas.js';

export interface AnalystRoutesDeps {
  creditRequestRepository: ICreditRequestRepository;
  userRepository: IUserRepository;
}

export function buildAnalystRoutes(deps: AnalystRoutesDeps) {
  const listUseCase = new ListAnalystCreditRequestsUseCase(deps.creditRequestRepository);
  const assignUseCase = new AssignAnalystUseCase(
    deps.creditRequestRepository,
    deps.userRepository,
  );
  const riskUseCase = new ClassifyRiskUseCase(deps.creditRequestRepository);
  const requestDocsUseCase = new RequestDocumentsUseCase(
    deps.creditRequestRepository,
    deps.userRepository,
  );
  const approveUseCase = new ApproveCreditRequestUseCase(
    deps.creditRequestRepository,
    deps.userRepository,
  );
  const rejectUseCase = new RejectCreditRequestUseCase(
    deps.creditRequestRepository,
    deps.userRepository,
  );
  const dashboardUseCase = new GetAnalystDashboardUseCase(deps.creditRequestRepository);

  return async function analystRoutes(app: FastifyInstance): Promise<void> {
    const typedApp = app.withTypeProvider<ZodTypeProvider>();

    typedApp.addHook('preHandler', authenticate);
    typedApp.addHook('preHandler', requireRole('ANALISTA'));

    typedApp.get('/credit-requests', {
      schema: {
        tags: ['Análise de Crédito (Analista)'],
        summary: 'Listar todas as solicitações com filtros e paginação',
        security: [{ bearerAuth: [] }],
        querystring: analystListQuerySchema,
      },
      handler: async (request, reply) => {
        const result = await listUseCase.execute(request.query);
        return reply.status(200).send(result);
      },
    });

    typedApp.patch('/credit-requests/:id/assign', {
      schema: {
        tags: ['Análise de Crédito (Analista)'],
        summary: 'Atribuir analista responsável e iniciar análise',
        security: [{ bearerAuth: [] }],
        params: idParamSchema,
      },
      handler: async (request, reply) => {
        const creditRequest = await assignUseCase.execute({
          creditRequestId: request.params.id,
          analystId: request.user.sub,
        });
        return reply.status(200).send({ creditRequest });
      },
    });

    typedApp.patch('/credit-requests/:id/risk', {
      schema: {
        tags: ['Análise de Crédito (Analista)'],
        summary: 'Classificar nível de risco (BAIXO, MEDIO, ALTO)',
        security: [{ bearerAuth: [] }],
        params: idParamSchema,
        body: classifyRiskBodySchema,
      },
      handler: async (request, reply) => {
        const creditRequest = await riskUseCase.execute({
          creditRequestId: request.params.id,
          riskLevel: request.body.riskLevel,
        });
        return reply.status(200).send({ creditRequest });
      },
    });

    typedApp.patch('/credit-requests/:id/request-documents', {
      schema: {
        tags: ['Análise de Crédito (Analista)'],
        summary: 'Solicitar documentação complementar ao cliente',
        security: [{ bearerAuth: [] }],
        params: idParamSchema,
        body: observationBodySchema,
      },
      handler: async (request, reply) => {
        const creditRequest = await requestDocsUseCase.execute({
          creditRequestId: request.params.id,
          analystId: request.user.sub,
          observation: request.body.observation,
        });
        return reply.status(200).send({ creditRequest });
      },
    });

    typedApp.patch('/credit-requests/:id/approve', {
      schema: {
        tags: ['Análise de Crédito (Analista)'],
        summary: 'Aprovar solicitação e registrar proposta com validade de 7 dias',
        security: [{ bearerAuth: [] }],
        params: idParamSchema,
        body: approveBodySchema,
      },
      handler: async (request, reply) => {
        const creditRequest = await approveUseCase.execute({
          creditRequestId: request.params.id,
          analystId: request.user.sub,
          ...request.body,
        });
        return reply.status(200).send({ creditRequest });
      },
    });

    typedApp.patch('/credit-requests/:id/reject', {
      schema: {
        tags: ['Análise de Crédito (Analista)'],
        summary: 'Reprovar solicitação com motivo obrigatório',
        security: [{ bearerAuth: [] }],
        params: idParamSchema,
        body: rejectBodySchema,
      },
      handler: async (request, reply) => {
        const creditRequest = await rejectUseCase.execute({
          creditRequestId: request.params.id,
          analystId: request.user.sub,
          rejectionReason: request.body.rejectionReason,
        });
        return reply.status(200).send({ creditRequest });
      },
    });

    typedApp.get('/dashboard', {
      schema: {
        tags: ['Análise de Crédito (Analista)'],
        summary: 'Obter indicadores gerenciais do dashboard de crédito',
        security: [{ bearerAuth: [] }],
      },
      handler: async (_request, reply) => {
        const metrics = await dashboardUseCase.execute();
        return reply.status(200).send(metrics);
      },
    });
  };
}
