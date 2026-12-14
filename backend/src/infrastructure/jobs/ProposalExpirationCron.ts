import cron from 'node-cron';
import type { ExpireOverdueProposalsUseCase } from '../../application/use-cases/credit/ExpireOverdueProposalsUseCase.js';

export function startProposalExpirationCron(
  expireUseCase: ExpireOverdueProposalsUseCase,
  scheduleExpression = '0 0 * * *',
) {
  const task = cron.schedule(scheduleExpression, () => {
    void expireUseCase.execute().catch((error) => {
      console.error('Error running proposal expiration cron:', error);
    });
  });

  return {
    stop: () => task.stop(),
  };
}
