import { describe, expect, it } from 'vitest';
import { formatCpfMask, isValidCpf, sanitizeCpf } from '@/utils/cpf';
import { formatCentsToBrl, formatPercent, parseBrlToCents } from '@/utils/formatters';

describe('formatters & cpf utils', () => {
  it('formats cents to BRL and parses BRL digits back to cents', () => {
    expect(formatCentsToBrl(123_456)).toContain('1.234,56');
    expect(formatCentsToBrl(94_560)).toContain('945,60');
    expect(formatCentsToBrl(0)).toContain('0,00');
    expect(parseBrlToCents('R$ 1.234,56')).toBe(123_456);
    expect(parseBrlToCents('')).toBe(0);
    expect(formatPercent(0.3001)).toBe('30,01%');
  });

  it('masks, sanitizes, and validates CPF correctly', () => {
    expect(sanitizeCpf('529.982.247-25')).toBe('52998224725');
    expect(formatCpfMask('52998224725')).toBe('529.982.247-25');
    expect(formatCpfMask('529982')).toBe('529.982');
    expect(isValidCpf('529.982.247-25')).toBe(true);
    expect(isValidCpf('111.111.111-11')).toBe(false);
    expect(isValidCpf('52998224726')).toBe(false);
  });
});
