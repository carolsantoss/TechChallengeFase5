import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { SimulateCreditUseCase } from '../../../application/use-cases/credit/SimulateCreditUseCase.js';
import { errorResponseSchema } from '../schemas/auth.schemas.js';
import {
  simulationBodySchema,
  simulationResponseSchema,
} from '../schemas/credit.schemas.js';

export function buildSimulationRoutes() {
  const simulateUseCase = new SimulateCreditUseCase();

  return async function simulationRoutes(app: FastifyInstance): Promise<void> {
    const typedApp = app.withTypeProvider<ZodTypeProvider>();

    typedApp.post('/', {
      schema: {
        tags: ['Simulação'],
        summary: 'Simular empréstimo/financiamento pela Tabela Price',
        body: simulationBodySchema,
        response: {
          200: simulationResponseSchema,
          400: errorResponseSchema,
          422: errorResponseSchema,
        },
      },
      handler: async (request, reply) => {
        const result = simulateUseCase.execute(request.body);
        return reply.status(200).send(result);
      },
    });
  };
}
