import type { CreditStatus } from '../enums.js';

export class DomainError extends Error {
  public readonly code: string;
  public readonly httpStatus: number;

  constructor(message: string, code = 'DOMAIN_ERROR', httpStatus = 422) {
    super(message);
    this.name = new.target.name;
    this.code = code;
    this.httpStatus = httpStatus;
  }
}

export class ValidationError extends DomainError {
  constructor(message: string, code = 'VALIDATION_ERROR') {
    super(message, code, 422);
  }
}

export class InvalidCpfError extends DomainError {
  constructor(message = 'CPF inválido') {
    super(message, 'INVALID_CPF', 422);
  }
}

export class InvalidStatusTransitionError extends DomainError {
  constructor(from: CreditStatus, to: CreditStatus) {
    super(
      `Transição de status inválida: ${from} -> ${to}`,
      'INVALID_STATUS_TRANSITION',
      422,
    );
  }
}

export class ObservationRequiredError extends DomainError {
  constructor(status: CreditStatus) {
    super(
      `Observação é obrigatória ao transitar para ${status}`,
      'OBSERVATION_REQUIRED',
      422,
    );
  }
}

export class ProposalExpiredError extends DomainError {
  constructor(message = 'Proposta expirada após o prazo de 7 dias') {
    super(message, 'PROPOSAL_EXPIRED', 422);
  }
}

export class UnauthorizedError extends DomainError {
  constructor(message = 'Não autenticado') {
    super(message, 'UNAUTHORIZED', 401);
  }
}

export class ForbiddenError extends DomainError {
  constructor(message = 'Acesso negado') {
    super(message, 'FORBIDDEN', 403);
  }
}

export class NotFoundError extends DomainError {
  constructor(message = 'Recurso não encontrado') {
    super(message, 'NOT_FOUND', 404);
  }
}

export class ConflictError extends DomainError {
  constructor(message = 'Conflito de dados') {
    super(message, 'CONFLICT', 409);
  }
}
