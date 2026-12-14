import type { CreditModality, CreditStatus, RiskLevel } from '../../../domain/enums.js';
import { NotFoundError } from '../../../domain/errors/DomainError.js';
import { PriceCalculator } from '../../../domain/services/PriceCalculator.js';
import { StatusMachine } from '../../../domain/services/StatusMachine.js';
import { CreditRequestPresenter } from '../../dtos/CreditRequestPresenter.js';
import type { ICreditRequestRepository } from '../../interfaces/ICreditRequestRepository.js';
import type { IUserRepository } from '../../interfaces/IUserRepository.js';
import { findCreditRequestOrThrow } from './creditRequestAccess.js';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export class ListAnalystCreditRequestsUseCase {
  constructor(private readonly creditRequestRepository: ICreditRequestRepository) {}

  public async execute(filters: {
    modality?: CreditModality;
    status?: CreditStatus;
    riskLevel?: RiskLevel;
    minAmountCents?: number;
    maxAmountCents?: number;
    incomeAlert?: boolean;
    page: number;
    limit: number;
  }) {
    const result = await this.creditRequestRepository.list({
      modality: filters.modality,
      status: filters.status,
      riskLevel: filters.riskLevel,
      minAmountCents:
        filters.minAmountCents !== undefined ? BigInt(filters.minAmountCents) : undefined,
      maxAmountCents:
        filters.maxAmountCents !== undefined ? BigInt(filters.maxAmountCents) : undefined,
      incomeAlert: filters.incomeAlert,
      page: filters.page,
      limit: filters.limit,
    });

    return {
      items: result.items.map(CreditRequestPresenter.toSummary),
      total: result.total,
      page: result.page,
      limit: result.limit,
    };
  }
}

export class AssignAnalystUseCase {
  constructor(
    private readonly creditRequestRepository: ICreditRequestRepository,
    private readonly userRepository: IUserRepository,
  ) {}

  public async execute(params: { creditRequestId: string; analystId: string }) {
    const record = await findCreditRequestOrThrow(
      this.creditRequestRepository,
      params.creditRequestId,
    );
    const analyst = await this.userRepository.findById(params.analystId);
    if (!analyst) {
      throw new NotFoundError('Analista não encontrado');
    }

    if (record.status === 'SOLICITADA') {
      StatusMachine.assertTransition(record.status, 'EM_ANALISE');
      const updated = await this.creditRequestRepository.transitionStatus({
        creditRequestId: record.id,
        previousStatus: record.status,
        newStatus: 'EM_ANALISE',
        changedById: analyst.id,
        changedByLabel: analyst.name,
        analystId: analyst.id,
        observation: `Solicitação atribuída ao analista ${analyst.name}`,
      });
      return CreditRequestPresenter.toDetail(updated);
    }

    StatusMachine.assertTransition(record.status, 'EM_ANALISE');
    const updated = await this.creditRequestRepository.transitionStatus({
      creditRequestId: record.id,
      previousStatus: record.status,
      newStatus: 'EM_ANALISE',
      changedById: analyst.id,
      changedByLabel: analyst.name,
      analystId: analyst.id,
      observation: `Analista ${analyst.name} assumiu a análise`,
    });
    return CreditRequestPresenter.toDetail(updated);
  }
}

export class ClassifyRiskUseCase {
  constructor(private readonly creditRequestRepository: ICreditRequestRepository) {}

  public async execute(params: { creditRequestId: string; riskLevel: RiskLevel }) {
    await findCreditRequestOrThrow(this.creditRequestRepository, params.creditRequestId);
    const updated = await this.creditRequestRepository.updateRiskLevel(
      params.creditRequestId,
      params.riskLevel,
    );
    return CreditRequestPresenter.toDetail(updated);
  }
}

export class RequestDocumentsUseCase {
  constructor(
    private readonly creditRequestRepository: ICreditRequestRepository,
    private readonly userRepository: IUserRepository,
  ) {}

  public async execute(params: {
    creditRequestId: string;
    analystId: string;
    observation: string;
  }) {
    const record = await findCreditRequestOrThrow(
      this.creditRequestRepository,
      params.creditRequestId,
    );
    StatusMachine.assertTransition(record.status, 'PENDENTE_DOCUMENTACAO', params.observation);

    const analyst = await this.userRepository.findById(params.analystId);
    if (!analyst) {
      throw new NotFoundError('Analista não encontrado');
    }

    const updated = await this.creditRequestRepository.transitionStatus({
      creditRequestId: record.id,
      previousStatus: record.status,
      newStatus: 'PENDENTE_DOCUMENTACAO',
      changedById: analyst.id,
      changedByLabel: analyst.name,
      analystId: analyst.id,
      observation: params.observation.trim(),
      comment: {
        authorId: analyst.id,
        content: params.observation.trim(),
      },
    });

    return CreditRequestPresenter.toDetail(updated);
  }
}

export class ApproveCreditRequestUseCase {
  constructor(
    private readonly creditRequestRepository: ICreditRequestRepository,
    private readonly userRepository: IUserRepository,
  ) {}

  public async execute(params: {
    creditRequestId: string;
    analystId: string;
    approvedAmountCents: number;
    monthlyInterestRate: number;
    installments: number;
    observation?: string;
  }) {
    const record = await findCreditRequestOrThrow(
      this.creditRequestRepository,
      params.creditRequestId,
    );
    StatusMachine.assertTransition(record.status, 'APROVADA', params.observation);

    const analyst = await this.userRepository.findById(params.analystId);
    if (!analyst) {
      throw new NotFoundError('Analista não encontrado');
    }

    const calc = PriceCalculator.calculate({
      principalCents: params.approvedAmountCents,
      monthlyInterestRate: params.monthlyInterestRate,
      installments: params.installments,
      monthlyIncomeCents: Number(record.monthlyIncomeCents),
    });

    const approvedAt = new Date();
    const expiresAt = new Date(approvedAt.getTime() + SEVEN_DAYS_MS);

    const updated = await this.creditRequestRepository.approveWithProposal({
      creditRequestId: record.id,
      previousStatus: record.status,
      analystId: analyst.id,
      analystName: analyst.name,
      approvedAmountCents: BigInt(params.approvedAmountCents),
      monthlyInterestRate: params.monthlyInterestRate,
      installments: params.installments,
      installmentAmountCents: BigInt(calc.installmentCents),
      totalCostCents: BigInt(calc.totalCostCents),
      approvedAt,
      expiresAt,
      observation: params.observation?.trim() ?? 'Proposta aprovada pelo analista',
    });

    return CreditRequestPresenter.toDetail(updated);
  }
}

export class RejectCreditRequestUseCase {
  constructor(
    private readonly creditRequestRepository: ICreditRequestRepository,
    private readonly userRepository: IUserRepository,
  ) {}

  public async execute(params: {
    creditRequestId: string;
    analystId: string;
    rejectionReason: string;
  }) {
    const record = await findCreditRequestOrThrow(
      this.creditRequestRepository,
      params.creditRequestId,
    );
    StatusMachine.assertTransition(record.status, 'REPROVADA', params.rejectionReason);

    const analyst = await this.userRepository.findById(params.analystId);
    if (!analyst) {
      throw new NotFoundError('Analista não encontrado');
    }

    const updated = await this.creditRequestRepository.rejectWithProposal({
      creditRequestId: record.id,
      previousStatus: record.status,
      analystId: analyst.id,
      analystName: analyst.name,
      rejectionReason: params.rejectionReason.trim(),
    });

    return CreditRequestPresenter.toDetail(updated);
  }
}

export class GetAnalystDashboardUseCase {
  constructor(private readonly creditRequestRepository: ICreditRequestRepository) {}

  public async execute() {
    return this.creditRequestRepository.getDashboardMetrics();
  }
}
