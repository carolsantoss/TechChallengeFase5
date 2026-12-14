import { PrismaClient, type CreditModality, type CreditStatus, type RiskLevel } from '@prisma/client';
import argon2 from 'argon2';
import { PriceCalculator } from '../src/domain/services/PriceCalculator.js';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const clientHash = await argon2.hash('Cliente@123', { type: argon2.argon2id });
  const analystHash = await argon2.hash('Analista@123', { type: argon2.argon2id });

  const client = await prisma.user.upsert({
    where: { email: 'cliente@liberaai.com' },
    update: {},
    create: {
      name: 'Maria Cliente Teste',
      cpf: '52998224725',
      email: 'cliente@liberaai.com',
      passwordHash: clientHash,
      role: 'CLIENTE',
    },
  });

  const analyst = await prisma.user.upsert({
    where: { email: 'analista@liberaai.com' },
    update: {},
    create: {
      name: 'Carlos Analista Sênior',
      cpf: '11144477735',
      email: 'analista@liberaai.com',
      passwordHash: analystHash,
      role: 'ANALISTA',
    },
  });

  const existingCount = await prisma.creditRequest.count();
  if (existingCount > 0) {
    console.log(`Seed skipped: ${existingCount} credit requests already exist.`);
    return;
  }

  const now = new Date();
  const daysAgo = (d: number) => new Date(now.getTime() - d * 24 * 60 * 60 * 1000);
  const daysAhead = (d: number) => new Date(now.getTime() + d * 24 * 60 * 60 * 1000);

  const scenarios: Array<{
    modality: CreditModality;
    purpose: string;
    requestedAmountCents: number;
    installments: number;
    monthlyIncomeCents: number;
    status: CreditStatus;
    riskLevel: RiskLevel | null;
    assigned: boolean;
    approvedAt?: Date;
    expiresAt?: Date;
    proposal?: {
      approvedAmountCents?: number;
      monthlyInterestRate?: number;
      installments?: number;
      rejectionReason?: string;
    };
    history: Array<{
      prev: CreditStatus | null;
      next: CreditStatus;
      byAnalyst?: boolean;
      bySystem?: boolean;
      obs: string;
      at: Date;
    }>;
  }> = [
    {
      modality: 'EMPRESTIMO_PESSOAL',
      purpose: 'Reforma da cozinha e sala',
      requestedAmountCents: 1_000_000,
      installments: 12,
      monthlyIncomeCents: 500_000,
      status: 'CONTRATADA',
      riskLevel: 'BAIXO',
      assigned: true,
      approvedAt: daysAgo(3),
      expiresAt: daysAhead(4),
      proposal: {
        approvedAmountCents: 1_000_000,
        monthlyInterestRate: 0.02,
        installments: 12,
      },
      history: [
        { prev: null, next: 'SOLICITADA', obs: 'Solicitação criada pelo cliente', at: daysAgo(5) },
        { prev: 'SOLICITADA', next: 'EM_ANALISE', byAnalyst: true, obs: 'Análise iniciada', at: daysAgo(4) },
        { prev: 'EM_ANALISE', next: 'APROVADA', byAnalyst: true, obs: 'Score e renda compatíveis', at: daysAgo(3) },
        { prev: 'APROVADA', next: 'CONTRATADA', obs: 'Proposta aceita pelo cliente', at: daysAgo(2) },
      ],
    },
    {
      modality: 'CREDITO_CONSIGNADO',
      purpose: 'Unificação de dívidas bancárias',
      requestedAmountCents: 2_500_000,
      installments: 24,
      monthlyIncomeCents: 700_000,
      status: 'APROVADA',
      riskLevel: 'BAIXO',
      assigned: true,
      approvedAt: daysAgo(1),
      expiresAt: daysAhead(6),
      proposal: {
        approvedAmountCents: 2_500_000,
        monthlyInterestRate: 0.0165,
        installments: 24,
      },
      history: [
        { prev: null, next: 'SOLICITADA', obs: 'Solicitação criada pelo cliente', at: daysAgo(3) },
        { prev: 'SOLICITADA', next: 'EM_ANALISE', byAnalyst: true, obs: 'Análise iniciada', at: daysAgo(2) },
        { prev: 'EM_ANALISE', next: 'APROVADA', byAnalyst: true, obs: 'Margem consignável confirmada', at: daysAgo(1) },
      ],
    },
    {
      modality: 'FINANCIAMENTO_VEICULO',
      purpose: 'Aquisição de automóvel seminovo',
      requestedAmountCents: 4_500_000,
      installments: 36,
      monthlyIncomeCents: 400_000, // Parcela > 30% da renda -> alerta!
      status: 'EM_ANALISE',
      riskLevel: 'ALTO',
      assigned: true,
      history: [
        { prev: null, next: 'SOLICITADA', obs: 'Solicitação criada pelo cliente', at: daysAgo(2) },
        { prev: 'SOLICITADA', next: 'EM_ANALISE', byAnalyst: true, obs: 'Alerta de comprometimento >30% em verificação', at: daysAgo(1) },
      ],
    },
    {
      modality: 'CAPITAL_GIRO_MEI',
      purpose: 'Compra de estoque para loja virtual',
      requestedAmountCents: 1_500_000,
      installments: 18,
      monthlyIncomeCents: 600_000,
      status: 'PENDENTE_DOCUMENTACAO',
      riskLevel: 'MEDIO',
      assigned: true,
      history: [
        { prev: null, next: 'SOLICITADA', obs: 'Solicitação criada pelo cliente', at: daysAgo(4) },
        { prev: 'SOLICITADA', next: 'EM_ANALISE', byAnalyst: true, obs: 'Análise iniciada', at: daysAgo(3) },
        { prev: 'EM_ANALISE', next: 'PENDENTE_DOCUMENTACAO', byAnalyst: true, obs: 'Enviar DASN-SIMEI e extrato bancário dos últimos 3 meses', at: daysAgo(2) },
      ],
    },
    {
      modality: 'AUMENTO_LIMITE_CARTAO',
      purpose: 'Despesas de viagem internacional',
      requestedAmountCents: 800_000,
      installments: 12,
      monthlyIncomeCents: 180_000, // Alerta > 30%
      status: 'REPROVADA',
      riskLevel: 'ALTO',
      assigned: true,
      proposal: {
        rejectionReason: 'Comprometimento de renda superior a 30% para o limite solicitado',
      },
      history: [
        { prev: null, next: 'SOLICITADA', obs: 'Solicitação criada pelo cliente', at: daysAgo(6) },
        { prev: 'SOLICITADA', next: 'EM_ANALISE', byAnalyst: true, obs: 'Análise iniciada', at: daysAgo(5) },
        { prev: 'EM_ANALISE', next: 'REPROVADA', byAnalyst: true, obs: 'Comprometimento de renda superior a 30% para o limite solicitado', at: daysAgo(4) },
      ],
    },
    {
      modality: 'CREDITO_GARANTIA_IMOVEL',
      purpose: 'Expansão de consultório odontológico',
      requestedAmountCents: 12_000_000,
      installments: 60,
      monthlyIncomeCents: 1_500_000,
      status: 'SOLICITADA',
      riskLevel: null,
      assigned: false,
      history: [
        { prev: null, next: 'SOLICITADA', obs: 'Solicitação criada pelo cliente', at: daysAgo(1) },
      ],
    },
    {
      modality: 'ANTECIPACAO_FGTS',
      purpose: 'Reserva de emergência familiar',
      requestedAmountCents: 400_000,
      installments: 10,
      monthlyIncomeCents: 350_000,
      status: 'CANCELADA',
      riskLevel: 'BAIXO',
      assigned: true,
      history: [
        { prev: null, next: 'SOLICITADA', obs: 'Solicitação criada pelo cliente', at: daysAgo(7) },
        { prev: 'SOLICITADA', next: 'CANCELADA', obs: 'Cliente desistiu da solicitação antes da análise', at: daysAgo(6) },
      ],
    },
    {
      modality: 'EMPRESTIMO_PESSOAL',
      purpose: 'Curso de pós-graduação',
      requestedAmountCents: 600_000,
      installments: 12,
      monthlyIncomeCents: 450_000,
      status: 'CONTRATADA',
      riskLevel: 'BAIXO',
      assigned: true,
      approvedAt: daysAgo(10),
      expiresAt: daysAgo(3),
      proposal: {
        approvedAmountCents: 600_000,
        monthlyInterestRate: 0.025,
        installments: 12,
      },
      history: [
        { prev: null, next: 'SOLICITADA', obs: 'Solicitação criada pelo cliente', at: daysAgo(12) },
        { prev: 'SOLICITADA', next: 'EM_ANALISE', byAnalyst: true, obs: 'Análise iniciada', at: daysAgo(11) },
        { prev: 'EM_ANALISE', next: 'APROVADA', byAnalyst: true, obs: 'Aprovado com taxa reduzida', at: daysAgo(10) },
        { prev: 'APROVADA', next: 'CONTRATADA', obs: 'Contrato assinado digitalmente', at: daysAgo(9) },
      ],
    },
  ];

  for (const s of scenarios) {
    const sim = PriceCalculator.simulateForModality({
      modality: s.modality,
      principalCents: s.requestedAmountCents,
      installments: s.installments,
      monthlyIncomeCents: s.monthlyIncomeCents,
    });

    const created = await prisma.creditRequest.create({
      data: {
        clientId: client.id,
        analystId: s.assigned ? analyst.id : null,
        modality: s.modality,
        purpose: s.purpose,
        requestedAmountCents: BigInt(s.requestedAmountCents),
        installments: s.installments,
        monthlyIncomeCents: BigInt(s.monthlyIncomeCents),
        estimatedInterestRate: sim.monthlyInterestRate,
        estimatedInstallmentCents: BigInt(sim.installmentCents),
        totalCostCents: BigInt(sim.totalCostCents),
        incomeCommitmentRatio: sim.incomeCommitmentRatio,
        incomeCommitmentAlert: sim.incomeCommitmentAlert,
        riskLevel: s.riskLevel,
        status: s.status,
        approvedAt: s.approvedAt ?? null,
        expiresAt: s.expiresAt ?? null,
        createdAt: s.history[0]?.at ?? now,
      },
    });

    if (s.proposal) {
      if (
        s.proposal.approvedAmountCents !== undefined &&
        s.proposal.monthlyInterestRate !== undefined &&
        s.proposal.installments !== undefined
      ) {
        const calc = PriceCalculator.calculate({
          principalCents: s.proposal.approvedAmountCents,
          monthlyInterestRate: s.proposal.monthlyInterestRate,
          installments: s.proposal.installments,
          monthlyIncomeCents: s.monthlyIncomeCents,
        });
        await prisma.proposal.create({
          data: {
            creditRequestId: created.id,
            approvedAmountCents: BigInt(s.proposal.approvedAmountCents),
            monthlyInterestRate: s.proposal.monthlyInterestRate,
            installments: s.proposal.installments,
            installmentAmountCents: BigInt(calc.installmentCents),
            totalCostCents: BigInt(calc.totalCostCents),
            decidedById: analyst.id,
            createdAt: s.approvedAt ?? now,
          },
        });
      } else if (s.proposal.rejectionReason) {
        await prisma.proposal.create({
          data: {
            creditRequestId: created.id,
            rejectionReason: s.proposal.rejectionReason,
            decidedById: analyst.id,
            createdAt: s.history[s.history.length - 1]?.at ?? now,
          },
        });
      }
    }

    for (const h of s.history) {
      await prisma.statusHistory.create({
        data: {
          creditRequestId: created.id,
          previousStatus: h.prev,
          newStatus: h.next,
          changedById: h.bySystem ? null : h.byAnalyst ? analyst.id : client.id,
          changedByLabel: h.bySystem ? 'Sistema' : h.byAnalyst ? analyst.name : client.name,
          observation: h.obs,
          changedAt: h.at,
        },
      });
    }
  }

  console.log('Seed completed: 2 users and 8 credit requests created.');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
