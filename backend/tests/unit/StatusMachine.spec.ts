import { describe, expect, it } from 'vitest';
import {
  InvalidStatusTransitionError,
  ObservationRequiredError,
  StatusMachine,
  type CreditStatus,
} from '../../src/domain/index.js';

const ALL_STATUSES: CreditStatus[] = [
  'SOLICITADA',
  'EM_ANALISE',
  'PENDENTE_DOCUMENTACAO',
  'APROVADA',
  'REPROVADA',
  'CONTRATADA',
  'CANCELADA',
];

const VALID_MATRIX: Record<CreditStatus, CreditStatus[]> = {
  SOLICITADA: ['EM_ANALISE', 'CANCELADA'],
  EM_ANALISE: ['PENDENTE_DOCUMENTACAO', 'APROVADA', 'REPROVADA', 'CANCELADA'],
  PENDENTE_DOCUMENTACAO: ['EM_ANALISE', 'CANCELADA'],
  APROVADA: ['CONTRATADA', 'CANCELADA'],
  REPROVADA: [],
  CONTRATADA: [],
  CANCELADA: [],
};

describe('StatusMachine', () => {
  it('allows only the defined transitions and rejects all others with 422', () => {
    for (const from of ALL_STATUSES) {
      for (const to of ALL_STATUSES) {
        const expectedValid = VALID_MATRIX[from].includes(to);
        expect(StatusMachine.canTransition(from, to)).toBe(expectedValid);

        if (expectedValid) {
          expect(() => StatusMachine.assertTransition(from, to, 'Observação válida')).not.toThrow();
        } else {
          expect(() => StatusMachine.assertTransition(from, to, 'Observação válida')).toThrow(
            InvalidStatusTransitionError,
          );
        }
      }
    }
  });

  it('requires non-empty observation when transitioning to REPROVADA or CANCELADA', () => {
    expect(() => StatusMachine.assertTransition('EM_ANALISE', 'REPROVADA')).toThrow(
      ObservationRequiredError,
    );
    expect(() => StatusMachine.assertTransition('EM_ANALISE', 'REPROVADA', '   ')).toThrow(
      ObservationRequiredError,
    );
    expect(() => StatusMachine.assertTransition('SOLICITADA', 'CANCELADA', '')).toThrow(
      ObservationRequiredError,
    );
    expect(() =>
      StatusMachine.assertTransition('EM_ANALISE', 'REPROVADA', 'Renda incompatível'),
    ).not.toThrow();
    expect(() =>
      StatusMachine.assertTransition('APROVADA', 'CANCELADA', 'Cliente recusou proposta'),
    ).not.toThrow();
  });

  it('does not require observation for non-rejection/non-cancellation transitions', () => {
    expect(() => StatusMachine.assertTransition('SOLICITADA', 'EM_ANALISE')).not.toThrow();
    expect(() =>
      StatusMachine.assertTransition('EM_ANALISE', 'PENDENTE_DOCUMENTACAO'),
    ).not.toThrow();
    expect(() => StatusMachine.assertTransition('PENDENTE_DOCUMENTACAO', 'EM_ANALISE')).not.toThrow();
    expect(() => StatusMachine.assertTransition('EM_ANALISE', 'APROVADA')).not.toThrow();
    expect(() => StatusMachine.assertTransition('APROVADA', 'CONTRATADA')).not.toThrow();
  });

  it('identifies final states correctly', () => {
    expect(StatusMachine.isFinalStatus('REPROVADA')).toBe(true);
    expect(StatusMachine.isFinalStatus('CONTRATADA')).toBe(true);
    expect(StatusMachine.isFinalStatus('CANCELADA')).toBe(true);
    expect(StatusMachine.isFinalStatus('SOLICITADA')).toBe(false);
    expect(StatusMachine.isFinalStatus('EM_ANALISE')).toBe(false);
    expect(StatusMachine.isFinalStatus('PENDENTE_DOCUMENTACAO')).toBe(false);
    expect(StatusMachine.isFinalStatus('APROVADA')).toBe(false);
  });
});
