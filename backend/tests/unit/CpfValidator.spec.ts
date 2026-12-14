import { describe, expect, it } from 'vitest';
import { CpfValidator, InvalidCpfError } from '../../src/domain/index.js';

describe('CpfValidator', () => {
  it('accepts valid CPFs with or without formatting', () => {
    expect(CpfValidator.isValid('52998224725')).toBe(true);
    expect(CpfValidator.isValid('529.982.247-25')).toBe(true);
    expect(CpfValidator.isValid('11144477735')).toBe(true);
    expect(CpfValidator.validateOrThrow('529.982.247-25')).toBe('52998224725');
  });

  it('rejects repeated digit sequences', () => {
    for (let d = 0; d <= 9; d += 1) {
      const repeated = String(d).repeat(11);
      expect(CpfValidator.isValid(repeated)).toBe(false);
    }
  });

  it('rejects CPFs with invalid check digits or wrong length', () => {
    expect(CpfValidator.isValid('52998224726')).toBe(false);
    expect(CpfValidator.isValid('52998224715')).toBe(false);
    expect(CpfValidator.isValid('1234567890')).toBe(false);
    expect(CpfValidator.isValid('123456789012')).toBe(false);
    expect(CpfValidator.isValid('')).toBe(false);
  });

  it('throws InvalidCpfError (422) from validateOrThrow when invalid', () => {
    try {
      CpfValidator.validateOrThrow('111.111.111-11');
      expect.fail('Expected InvalidCpfError');
    } catch (error) {
      expect(error).toBeInstanceOf(InvalidCpfError);
      expect((error as InvalidCpfError).httpStatus).toBe(422);
    }
  });
});
