import { ExpireOverdueProposalsUseCase } from '../application/use-cases/credit/ExpireOverdueProposalsUseCase.js';
import { env } from '../infrastructure/config/env.js';
import { prisma } from '../infrastructure/database/prisma.js';
import { startProposalExpirationCron } from '../infrastructure/jobs/ProposalExpirationCron.js';
import { PrismaCreditRequestRepository } from '../infrastructure/repositories/PrismaCreditRequestRepository.js';
import { buildApp } from './app.js';

async function start(): Promise<void> {
  const creditRequestRepository = new PrismaCreditRequestRepository(prisma);
  const expireUseCase = new ExpireOverdueProposalsUseCase(creditRequestRepository);
  const expirationCron = startProposalExpirationCron(expireUseCase);

  const app = await buildApp({ creditRequestRepository });

  const shutdown = async (signal: string) => {
    app.log.info({ signal }, 'Shutting down server');
    expirationCron.stop();
    await app.close();
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  await app.listen({
    port: env.PORT,
    host: '0.0.0.0',
  });
}

start().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
