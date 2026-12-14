import { describe, expect, it } from 'vitest';
import {
  MODALITY_DEFAULT_RATES,
  PriceCalculator,
  ValidationError,
  type CreditModality,
} from '../../src/domain/index.js';

describe('PriceCalculator', () => {
  it('calculates the official PDF example: R$ 10.000,00 at 2% a.m. in 12x = R$ 945,60 (94560 cents)', () => {
    const result = PriceCalculator.calculate({
      principalCents: 1_000_000,
      monthlyInterestRate: 0.02,
      installments: 12,
      monthlyIncomeCents: 500_000,
    });

    expect(result.installmentCents).toBe(94_560);
    expect(result.totalCostCents).toBe(94_560 * 12);
    expect(result.totalInterestCents).toBe(94_560 * 12 - 1_000_000);
    expect(result.incomeCommitmentAlert).toBe(false);
  });

  it('does not trigger income commitment alert at exactly 30.00%', () => {
    const result = PriceCalculator.calculate({
      principalCents: 300_000,
      monthlyInterestRate: 0,
      installments: 1,
      monthlyIncomeCents: 1_000_000,
    });

    expect(result.installmentCents).toBe(300_000);
    expect(result.incomeCommitmentRatio).toBe(0.3);
    expect(result.incomeCommitmentAlert).toBe(false);
  });

  it('triggers income commitment alert at 30.01%', () => {
    const result = PriceCalculator.calculate({
      principalCents: 300_100,
      monthlyInterestRate: 0,
      installments: 1,
      monthlyIncomeCents: 1_000_000,
    });

    expect(result.installmentCents).toBe(300_100);
    expect(result.incomeCommitmentRatio).toBe(0.3001);
    expect(result.incomeCommitmentAlert).toBe(true);
  });

  it('checks 30% boundary with interest rate (94560 / 315200 = 0.30 exactly)', () => {
    const atLimit = PriceCalculator.calculate({
      principalCents: 1_000_000,
      monthlyInterestRate: 0.02,
      installments: 12,
      monthlyIncomeCents: 315_200,
    });
    expect(atLimit.incomeCommitmentRatio).toBe(0.3);
    expect(atLimit.incomeCommitmentAlert).toBe(false);

    const aboveLimit = PriceCalculator.calculate({
      principalCents: 1_000_000,
      monthlyInterestRate: 0.02,
      installments: 12,
      monthlyIncomeCents: 315_095,
    });
    expect(aboveLimit.incomeCommitmentRatio).toBe(0.3001);
    expect(aboveLimit.incomeCommitmentAlert).toBe(true);
  });

  it('simulates using default rates for every credit modality', () => {
    const modalities = Object.keys(MODALITY_DEFAULT_RATES) as CreditModality[];
    expect(modalities).toHaveLength(7);

    for (const modality of modalities) {
      const sim = PriceCalculator.simulateForModality({
        modality,
        principalCents: 500_000,
        installments: 10,
        monthlyIncomeCents: 400_000,
      });

      expect(sim.monthlyInterestRate).toBe(MODALITY_DEFAULT_RATES[modality]);
      expect(sim.installmentCents).toBeGreaterThan(50_000);
      expect(sim.totalCostCents).toBe(sim.installmentCents * 10);
    }
  });

  it('throws ValidationError for invalid inputs', () => {
    expect(() =>
      PriceCalculator.calculate({
        principalCents: 0,
        monthlyInterestRate: 0.02,
        installments: 12,
        monthlyIncomeCents: 500_000,
      }),
    ).toThrow(ValidationError);

    expect(() =>
      PriceCalculator.calculate({
        principalCents: 100_000,
        monthlyInterestRate: -0.01,
        installments: 12,
        monthlyIncomeCents: 500_000,
      }),
    ).toThrow(ValidationError);

    expect(() =>
      PriceCalculator.calculate({
        principalCents: 100_000,
        monthlyInterestRate: 0.02,
        installments: 0,
        monthlyIncomeCents: 500_000,
      }),
    ).toThrow(ValidationError);

    expect(() =>
      PriceCalculator.calculate({
        principalCents: 100_000,
        monthlyInterestRate: 0.02,
        installments: 12,
        monthlyIncomeCents: 0,
      }),
    ).toThrow(ValidationError);
  });
});
