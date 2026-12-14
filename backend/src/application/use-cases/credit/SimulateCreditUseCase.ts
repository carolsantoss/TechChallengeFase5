import type { CreditModality } from '../../../domain/enums.js';
import { PriceCalculator } from '../../../domain/services/PriceCalculator.js';

export interface SimulateCreditInput {
  modality: CreditModality;
  requestedAmountCents: number;
  installments: number;
  monthlyIncomeCents: number;
}

export interface SimulateCreditOutput {
  modality: CreditModality;
  requestedAmountCents: number;
  installments: number;
  monthlyIncomeCents: number;
  monthlyInterestRate: number;
  installmentCents: number;
  totalCostCents: number;
  totalInterestCents: number;
  incomeCommitmentRatio: number;
  incomeCommitmentAlert: boolean;
}

export class SimulateCreditUseCase {
  public execute(input: SimulateCreditInput): SimulateCreditOutput {
    const sim = PriceCalculator.simulateForModality({
      modality: input.modality,
      principalCents: input.requestedAmountCents,
      installments: input.installments,
      monthlyIncomeCents: input.monthlyIncomeCents,
    });

    return {
      modality: input.modality,
      requestedAmountCents: input.requestedAmountCents,
      installments: input.installments,
      monthlyIncomeCents: input.monthlyIncomeCents,
      ...sim,
    };
  }
}
