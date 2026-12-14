import type { CreditStatus } from '../enums.js';
import {
  InvalidStatusTransitionError,
  ObservationRequiredError,
} from '../errors/DomainError.js';

const ALLOWED_TRANSITIONS: Record<CreditStatus, readonly CreditStatus[]> = {
  SOLICITADA: ['EM_ANALISE', 'CANCELADA'],
  EM_ANALISE: ['PENDENTE_DOCUMENTACAO', 'APROVADA', 'REPROVADA', 'CANCELADA'],
  PENDENTE_DOCUMENTACAO: ['EM_ANALISE', 'CANCELADA'],
  APROVADA: ['CONTRATADA', 'CANCELADA'],
  REPROVADA: [],
  CONTRATADA: [],
  CANCELADA: [],
};

const OBSERVATION_REQUIRED_STATUSES: ReadonlySet<CreditStatus> = new Set([
  'REPROVADA',
  'CANCELADA',
]);

export class StatusMachine {
  public static getAllowedTransitions(status: CreditStatus): readonly CreditStatus[] {
    return ALLOWED_TRANSITIONS[status];
  }

  public static isFinalStatus(status: CreditStatus): boolean {
    return ALLOWED_TRANSITIONS[status].length === 0;
  }

  public static canTransition(from: CreditStatus, to: CreditStatus): boolean {
    return ALLOWED_TRANSITIONS[from].includes(to);
  }

  public static assertTransition(
    from: CreditStatus,
    to: CreditStatus,
    observation?: string | null,
  ): void {
    if (!StatusMachine.canTransition(from, to)) {
      throw new InvalidStatusTransitionError(from, to);
    }

    if (OBSERVATION_REQUIRED_STATUSES.has(to) && (!observation || observation.trim().length === 0)) {
      throw new ObservationRequiredError(to);
    }
  }
}
