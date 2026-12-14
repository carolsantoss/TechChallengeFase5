export class LgpdMasker {
  public static maskCpf(cpf: string): string {
    const digits = cpf.replace(/\D/g, '');
    if (digits.length !== 11) {
      return '***.***.***-**';
    }
    return `***.${digits.slice(3, 6)}.${digits.slice(6, 9)}-**`;
  }

  public static maskIncome(cents: number | bigint, authorized = false): string {
    if (!authorized) {
      return 'R$ ***,**';
    }

    const reais = Number(cents) / 100;
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(reais);
  }
}
