import { describe, expect, it } from 'vitest';
import { LgpdMasker } from '../../src/domain/index.js';

describe('LgpdMasker', () => {
  it('masks 11-digit CPF as ***.456.789-**', () => {
    expect(LgpdMasker.maskCpf('12345678901')).toBe('***.456.789-**');
    expect(LgpdMasker.maskCpf('123.456.789-01')).toBe('***.456.789-**');
  });

  it('masks malformed CPF safely', () => {
    expect(LgpdMasker.maskCpf('123')).toBe('***.***.***-**');
  });

  it('masks income when unauthorized and formats BRL when authorized', () => {
    expect(LgpdMasker.maskIncome(500_000)).toBe('R$ ***,**');
    expect(LgpdMasker.maskIncome(500_000, false)).toBe('R$ ***,**');
    expect(LgpdMasker.maskIncome(500_000, true)).toContain('5.000,00');
  });
});
