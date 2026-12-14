import { InvalidCpfError } from '../errors/DomainError.js';

export class CpfValidator {
  public static sanitize(cpf: string): string {
    return cpf.replace(/\D/g, '');
  }

  public static isValid(cpf: string): boolean {
    const digits = CpfValidator.sanitize(cpf);

    if (digits.length !== 11) {
      return false;
    }

    if (/^(\d)\1{10}$/.test(digits)) {
      return false;
    }

    const firstDigit = CpfValidator.computeCheckDigit(digits.slice(0, 9), 10);
    if (firstDigit !== Number(digits[9])) {
      return false;
    }

    const secondDigit = CpfValidator.computeCheckDigit(digits.slice(0, 10), 11);
    return secondDigit === Number(digits[10]);
  }

  public static validateOrThrow(cpf: string): string {
    const digits = CpfValidator.sanitize(cpf);
    if (!CpfValidator.isValid(digits)) {
      throw new InvalidCpfError();
    }
    return digits;
  }

  private static computeCheckDigit(baseDigits: string, startWeight: number): number {
    let sum = 0;
    for (let i = 0; i < baseDigits.length; i += 1) {
      sum += Number(baseDigits[i]) * (startWeight - i);
    }
    const remainder = sum % 11;
    return remainder < 2 ? 0 : 11 - remainder;
  }
}
