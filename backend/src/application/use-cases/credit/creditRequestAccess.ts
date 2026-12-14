import type { UserRole } from '../../../domain/enums.js';
import { ForbiddenError, NotFoundError } from '../../../domain/errors/DomainError.js';
import type {
  CreditRequestDetailRecord,
  ICreditRequestRepository,
} from '../../interfaces/ICreditRequestRepository.js';

export async function findCreditRequestOrThrow(
  repository: ICreditRequestRepository,
  id: string,
): Promise<CreditRequestDetailRecord> {
  const record = await repository.findById(id);
  if (!record) {
    throw new NotFoundError('Solicitação de crédito não encontrada');
  }
  return record;
}

export async function findAuthorizedCreditRequest(
  repository: ICreditRequestRepository,
  id: string,
  actor: { id: string; role: UserRole },
): Promise<CreditRequestDetailRecord> {
  const record = await findCreditRequestOrThrow(repository, id);
  if (actor.role === 'CLIENTE' && record.clientId !== actor.id) {
    throw new ForbiddenError('Você não tem permissão para acessar esta solicitação');
  }
  return record;
}
