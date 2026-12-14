import type { CreditModality } from '../../../domain/enums.js';
import { NotFoundError } from '../../../domain/errors/DomainError.js';
import { PriceCalculator } from '../../../domain/services/PriceCalculator.js';
import { CreditRequestPresenter } from '../../dtos/CreditRequestPresenter.js';
import type { ICreditRequestRepository } from '../../interfaces/ICreditRequestRepository.js';
import type { IUserRepository } from '../../interfaces/IUserRepository.js';

export interface CreateCreditRequestInput {
  clientId: string;
  modality: CreditModality;
  purpose: string;
  requestedAmountCents: number;
  installments: number;
  monthlyIncomeCents: number;
}

export class CreateCreditRequestUseCase {
  constructor(
    private readonly creditRequestRepository: ICreditRequestRepository,
    private readonly userRepository: IUserRepository,
  ) {}

  public async execute(input: CreateCreditRequestInput) {
    const client = await this.userRepository.findById(input.clientId);
    if (!client) {
      throw new NotFoundError('Cliente não encontrado');
    }

    const sim = PriceCalculator.simulateForModality({
      modality: input.modality,
      principalCents: input.requestedAmountCents,
      installments: input.installments,
      monthlyIncomeCents: input.monthlyIncomeCents,
    });

    const created = await this.creditRequestRepository.createWithInitialHistory({
      clientId: client.id,
      modality: input.modality,
      purpose: input.purpose.trim(),
      requestedAmountCents: BigInt(input.requestedAmountCents),
      installments: input.installments,
      monthlyIncomeCents: BigInt(input.monthlyIncomeCents),
      estimatedInterestRate: sim.monthlyInterestRate,
      estimatedInstallmentCents: BigInt(sim.installmentCents),
      totalCostCents: BigInt(sim.totalCostCents),
      incomeCommitmentRatio: sim.incomeCommitmentRatio,
      incomeCommitmentAlert: sim.incomeCommitmentAlert,
      changedByLabel: client.name,
      initialObservation: 'Solicitação registrada pelo cliente',
    });

    return CreditRequestPresenter.toDetail(created);
  }
}
