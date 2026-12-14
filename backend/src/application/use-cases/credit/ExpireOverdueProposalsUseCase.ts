import { StatusMachine } from '../../../domain/services/StatusMachine.js';
import type { ICreditRequestRepository } from '../../interfaces/ICreditRequestRepository.js';

export const PROPOSAL_EXPIRATION_OBSERVATION =
  'Proposta expirada automaticamente após 7 dias sem aceite';

export class ExpireOverdueProposalsUseCase {
  constructor(private readonly creditRequestRepository: ICreditRequestRepository) {}

  public async execute(now: Date = new Date()): Promise<{ expiredCount: number }> {
    const overdueList = await this.creditRequestRepository.findExpiredApproved(now);
    let expiredCount = 0;

    for (const item of overdueList) {
      StatusMachine.assertTransition(item.status, 'CANCELADA', PROPOSAL_EXPIRATION_OBSERVATION);
      await this.creditRequestRepository.transitionStatus({
        creditRequestId: item.id,
        previousStatus: item.status,
        newStatus: 'CANCELADA',
        changedById: null,
        changedByLabel: 'Sistema',
        observation: PROPOSAL_EXPIRATION_OBSERVATION,
      });
      expiredCount += 1;
    }

    return { expiredCount };
  }
}
