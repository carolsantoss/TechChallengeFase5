import { Decimal } from 'decimal.js';
import type { CreditModality } from '../enums.js';
import { ValidationError } from '../errors/DomainError.js';

export const INCOME_COMMITMENT_LIMIT = new Decimal('0.30');

export const MODALITY_DEFAULT_RATES: Record<CreditModality, number> = {
  CREDITO_GARANTIA_IMOVEL: 0.0115,
  ANTECIPACAO_FGTS: 0.0149,
  CREDITO_CONSIGNADO: 0.0165,
  FINANCIAMENTO_VEICULO: 0.0175,
  CAPITAL_GIRO_MEI: 0.022,
  EMPRESTIMO_PESSOAL: 0.029,
  AUMENTO_LIMITE_CARTAO: 0.035,
};

export interface PriceCalculationInput {
  principalCents: number;
  monthlyInterestRate: number;
  installments: number;
  monthlyIncomeCents: number;
}

export interface PriceCalculationResult {
  installmentCents: number;
  totalCostCents: number;
  totalInterestCents: number;
  incomeCommitmentRatio: number;
  incomeCommitmentAlert: boolean;
}

export class PriceCalculator {
  public static getDefaultMonthlyRate(modality: CreditModality): number {
    return MODALITY_DEFAULT_RATES[modality];
  }

  public static calculate(input: PriceCalculationInput): PriceCalculationResult {
    const { principalCents, monthlyInterestRate, installments, monthlyIncomeCents } = input;

    if (!Number.isInteger(principalCents) || principalCents <= 0) {
      throw new ValidationError('Valor solicitado deve ser um inteiro positivo em centavos');
    }
    if (!Number.isFinite(monthlyInterestRate) || monthlyInterestRate < 0) {
      throw new ValidationError('Taxa de juros mensal deve ser um número maior ou igual a zero');
    }
    if (!Number.isInteger(installments) || installments < 1) {
      throw new ValidationError('Número de parcelas deve ser um inteiro maior ou igual a 1');
    }
    if (!Number.isInteger(monthlyIncomeCents) || monthlyIncomeCents <= 0) {
      throw new ValidationError('Renda mensal deve ser um inteiro positivo em centavos');
    }

    const pv = new Decimal(principalCents);
    const rate = new Decimal(monthlyInterestRate);
    const n = new Decimal(installments);
    const income = new Decimal(monthlyIncomeCents);

    let pmtDecimal: Decimal;
    if (rate.isZero()) {
      pmtDecimal = pv.div(n);
    } else {
      // PMT = PV * i / (1 - (1 + i)^-n)
      const onePlusI = rate.plus(1);
      const denominator = new Decimal(1).minus(onePlusI.pow(n.neg()));
      pmtDecimal = pv.times(rate).div(denominator);
    }

    const installmentCents = pmtDecimal
      .toDecimalPlaces(0, Decimal.ROUND_HALF_UP)
      .toNumber();
    const totalCostCents = installmentCents * installments;
    const totalInterestCents = totalCostCents - principalCents;

    const rawCommitment = new Decimal(installmentCents).div(income);
    const incomeCommitmentAlert = rawCommitment.gt(INCOME_COMMITMENT_LIMIT);
    const incomeCommitmentRatio = rawCommitment
      .toDecimalPlaces(4, Decimal.ROUND_HALF_UP)
      .toNumber();

    return {
      installmentCents,
      totalCostCents,
      totalInterestCents,
      incomeCommitmentRatio,
      incomeCommitmentAlert,
    };
  }

  public static simulateForModality(params: {
    modality: CreditModality;
    principalCents: number;
    installments: number;
    monthlyIncomeCents: number;
  }): PriceCalculationResult & { monthlyInterestRate: number } {
    const monthlyInterestRate = PriceCalculator.getDefaultMonthlyRate(params.modality);
    const result = PriceCalculator.calculate({
      principalCents: params.principalCents,
      monthlyInterestRate,
      installments: params.installments,
      monthlyIncomeCents: params.monthlyIncomeCents,
    });

    return {
      monthlyInterestRate,
      ...result,
    };
  }
}
