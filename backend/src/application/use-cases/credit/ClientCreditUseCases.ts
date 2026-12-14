import type { UserRole } from '../../../domain/enums.js';
import { NotFoundError, ProposalExpiredError } from '../../../domain/errors/DomainError.js';
import { StatusMachine } from '../../../domain/services/StatusMachine.js';
import { CreditRequestPresenter } from '../../dtos/CreditRequestPresenter.js';
import type { ICreditRequestRepository } from '../../interfaces/ICreditRequestRepository.js';
import type { IUserRepository } from '../../interfaces/IUserRepository.js';
import { findAuthorizedCreditRequest } from './creditRequestAccess.js';
import { PROPOSAL_EXPIRATION_OBSERVATION } from './ExpireOverdueProposalsUseCase.js';

export class ListClientCreditRequestsUseCase {
  constructor(private readonly creditRequestRepository: ICreditRequestRepository) {}

  public async execute(params: { clientId: string; page: number; limit: number }) {
    const result = await this.creditRequestRepository.list({
      clientId: params.clientId,
      page: params.page,
      limit: params.limit,
    });

    return {
      items: result.items.map(CreditRequestPresenter.toSummary),
      total: result.total,
      page: result.page,
      limit: result.limit,
    };
  }
}

export class GetCreditRequestDetailUseCase {
  constructor(private readonly creditRequestRepository: ICreditRequestRepository) {}

  public async execute(params: { id: string; actorId: string; actorRole: UserRole }) {
    let record = await findAuthorizedCreditRequest(this.creditRequestRepository, params.id, {
      id: params.actorId,
      role: params.actorRole,
    });

    if (
      record.status === 'APROVADA' &&
      record.expiresAt &&
      record.expiresAt.getTime() < Date.now()
    ) {
      record = await this.creditRequestRepository.transitionStatus({
        creditRequestId: record.id,
        previousStatus: record.status,
        newStatus: 'CANCELADA',
        changedById: null,
        changedByLabel: 'Sistema',
        observation: PROPOSAL_EXPIRATION_OBSERVATION,
      });
    }

    return CreditRequestPresenter.toDetail(record);
  }
}

export class AddCreditRequestCommentUseCase {
  constructor(
    private readonly creditRequestRepository: ICreditRequestRepository,
    private readonly userRepository: IUserRepository,
  ) {}

  public async execute(params: {
    creditRequestId: string;
    actorId: string;
    actorRole: UserRole;
    content: string;
  }) {
    const record = await findAuthorizedCreditRequest(
      this.creditRequestRepository,
      params.creditRequestId,
      { id: params.actorId, role: params.actorRole },
    );

    const actor = await this.userRepository.findById(params.actorId);
    if (!actor) {
      throw new NotFoundError('Usuário não encontrado');
    }

    const trimmedContent = params.content.trim();

    if (params.actorRole === 'CLIENTE' && record.status === 'PENDENTE_DOCUMENTACAO') {
      StatusMachine.assertTransition(record.status, 'EM_ANALISE');
      const updated = await this.creditRequestRepository.transitionStatus({
        creditRequestId: record.id,
        previousStatus: record.status,
        newStatus: 'EM_ANALISE',
        changedById: actor.id,
        changedByLabel: actor.name,
        observation: 'Cliente respondeu pendência e reenviou informações',
        comment: {
          authorId: actor.id,
          content: trimmedContent,
        },
      });
      return CreditRequestPresenter.toDetail(updated);
    }

    const updated = await this.creditRequestRepository.addComment({
      creditRequestId: record.id,
      authorId: actor.id,
      content: trimmedContent,
    });
    return CreditRequestPresenter.toDetail(updated);
  }
}

export class CancelCreditRequestUseCase {
  constructor(
    private readonly creditRequestRepository: ICreditRequestRepository,
    private readonly userRepository: IUserRepository,
  ) {}

  public async execute(params: {
    creditRequestId: string;
    clientId: string;
    observation: string;
  }) {
    const record = await findAuthorizedCreditRequest(
      this.creditRequestRepository,
      params.creditRequestId,
      { id: params.clientId, role: 'CLIENTE' },
    );

    StatusMachine.assertTransition(record.status, 'CANCELADA', params.observation);

    const client = await this.userRepository.findById(params.clientId);
    if (!client) {
      throw new NotFoundError('Cliente não encontrado');
    }

    const updated = await this.creditRequestRepository.transitionStatus({
      creditRequestId: record.id,
      previousStatus: record.status,
      newStatus: 'CANCELADA',
      changedById: client.id,
      changedByLabel: client.name,
      observation: params.observation.trim(),
    });

    return CreditRequestPresenter.toDetail(updated);
  }
}

export class AcceptProposalUseCase {
  constructor(
    private readonly creditRequestRepository: ICreditRequestRepository,
    private readonly userRepository: IUserRepository,
  ) {}

  public async execute(params: { creditRequestId: string; clientId: string }) {
    const record = await findAuthorizedCreditRequest(
      this.creditRequestRepository,
      params.creditRequestId,
      { id: params.clientId, role: 'CLIENTE' },
    );

    StatusMachine.assertTransition(record.status, 'CONTRATADA');

    if (record.expiresAt && record.expiresAt.getTime() < Date.now()) {
      await this.creditRequestRepository.transitionStatus({
        creditRequestId: record.id,
        previousStatus: record.status,
        newStatus: 'CANCELADA',
        changedById: null,
        changedByLabel: 'Sistema',
        observation: 'Proposta expirada automaticamente após 7 dias sem aceite',
      });
      throw new ProposalExpiredError();
    }

    const client = await this.userRepository.findById(params.clientId);
    if (!client) {
      throw new NotFoundError('Cliente não encontrado');
    }

    const updated = await this.creditRequestRepository.transitionStatus({
      creditRequestId: record.id,
      previousStatus: record.status,
      newStatus: 'CONTRATADA',
      changedById: client.id,
      changedByLabel: client.name,
      observation: 'Proposta aceita e contratada pelo cliente',
    });

    return CreditRequestPresenter.toDetail(updated);
  }
}

export class RejectProposalUseCase {
  constructor(
    private readonly creditRequestRepository: ICreditRequestRepository,
    private readonly userRepository: IUserRepository,
  ) {}

  public async execute(params: {
    creditRequestId: string;
    clientId: string;
    observation: string;
  }) {
    const record = await findAuthorizedCreditRequest(
      this.creditRequestRepository,
      params.creditRequestId,
      { id: params.clientId, role: 'CLIENTE' },
    );

    if (record.status !== 'APROVADA') {
      StatusMachine.assertTransition(record.status, 'CONTRATADA'); // força 422 se não estiver APROVADA
    }

    StatusMachine.assertTransition(record.status, 'CANCELADA', params.observation);

    const client = await this.userRepository.findById(params.clientId);
    if (!client) {
      throw new NotFoundError('Cliente não encontrado');
    }

    const updated = await this.creditRequestRepository.transitionStatus({
      creditRequestId: record.id,
      previousStatus: record.status,
      newStatus: 'CANCELADA',
      changedById: client.id,
      changedByLabel: client.name,
      observation: params.observation.trim(),
    });

    return CreditRequestPresenter.toDetail(updated);
  }
}
