import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type {
  ApproveCreditRequestParams,
  CreateCreditRequestData,
  CreditRequestDetailRecord,
  CreditRequestRecord,
  DashboardMetrics,
  ICreditRequestRepository,
  ListCreditRequestsFilters,
  PaginatedCreditRequests,
  RejectCreditRequestParams,
  TransitionStatusParams,
} from '../../src/application/interfaces/ICreditRequestRepository.js';
import type {
  CreateUserInput,
  IUserRepository,
  UserRecord,
} from '../../src/application/interfaces/IUserRepository.js';
import type { CreditModality, CreditStatus, RiskLevel } from '../../src/domain/enums.js';
import { prisma } from '../../src/infrastructure/database/prisma.js';
import { Argon2PasswordHasher } from '../../src/infrastructure/security/Argon2PasswordHasher.js';
import { buildApp } from '../../src/presentation/app.js';

class InMemoryUserRepo implements IUserRepository {
  public readonly users: UserRecord[] = [];
  public clear() {
    this.users.length = 0;
  }
  async create(data: CreateUserInput): Promise<UserRecord> {
    const user: UserRecord = { id: randomUUID(), ...data, createdAt: new Date() };
    this.users.push(user);
    return user;
  }
  async findByEmail(email: string) {
    return this.users.find((u) => u.email === email) ?? null;
  }
  async findByCpf(cpf: string) {
    return this.users.find((u) => u.cpf === cpf) ?? null;
  }
  async findById(id: string) {
    return this.users.find((u) => u.id === id) ?? null;
  }
}

class InMemoryCreditRequestRepo implements ICreditRequestRepository {
  private readonly items: CreditRequestDetailRecord[] = [];

  constructor(private readonly userRepo: InMemoryUserRepo) {}

  public clear() {
    this.items.length = 0;
  }

  async createWithInitialHistory(
    data: CreateCreditRequestData,
  ): Promise<CreditRequestDetailRecord> {
    const client = await this.userRepo.findById(data.clientId);
    if (!client) throw new Error('Client not found');
    const now = new Date();
    const id = randomUUID();
    const record: CreditRequestDetailRecord = {
      id,
      clientId: data.clientId,
      analystId: null,
      modality: data.modality,
      purpose: data.purpose,
      requestedAmountCents: data.requestedAmountCents,
      installments: data.installments,
      monthlyIncomeCents: data.monthlyIncomeCents,
      estimatedInterestRate: data.estimatedInterestRate,
      estimatedInstallmentCents: data.estimatedInstallmentCents,
      totalCostCents: data.totalCostCents,
      incomeCommitmentRatio: data.incomeCommitmentRatio,
      incomeCommitmentAlert: data.incomeCommitmentAlert,
      riskLevel: null,
      status: 'SOLICITADA',
      approvedAt: null,
      expiresAt: null,
      createdAt: now,
      updatedAt: now,
      client: {
        id: client.id,
        name: client.name,
        cpf: client.cpf,
        email: client.email,
        role: client.role,
      },
      analyst: null,
      proposal: null,
      attachments: [],
      comments: [],
      statusHistory: [
        {
          id: randomUUID(),
          creditRequestId: id,
          previousStatus: null,
          newStatus: 'SOLICITADA',
          changedById: data.clientId,
          changedByLabel: data.changedByLabel,
          observation: data.initialObservation,
          changedAt: now,
        },
      ],
    };
    this.items.push(record);
    return structuredClone(record);
  }

  async findById(id: string): Promise<CreditRequestDetailRecord | null> {
    const found = this.items.find((i) => i.id === id);
    return found ? structuredClone(found) : null;
  }

  async list(filters: ListCreditRequestsFilters): Promise<PaginatedCreditRequests> {
    let filtered = [...this.items];
    if (filters.clientId) filtered = filtered.filter((i) => i.clientId === filters.clientId);
    if (filters.modality) filtered = filtered.filter((i) => i.modality === filters.modality);
    if (filters.status) filtered = filtered.filter((i) => i.status === filters.status);
    if (filters.riskLevel) filtered = filtered.filter((i) => i.riskLevel === filters.riskLevel);
    if (filters.incomeAlert !== undefined) {
      filtered = filtered.filter((i) => i.incomeCommitmentAlert === filters.incomeAlert);
    }
    if (filters.minAmountCents !== undefined) {
      filtered = filtered.filter((i) => i.requestedAmountCents >= filters.minAmountCents!);
    }
    if (filters.maxAmountCents !== undefined) {
      filtered = filtered.filter((i) => i.requestedAmountCents <= filters.maxAmountCents!);
    }

    const total = filtered.length;
    const start = (filters.page - 1) * filters.limit;
    const paged = filtered.slice(start, start + filters.limit).map((i) => structuredClone(i));
    return { items: paged, total, page: filters.page, limit: filters.limit };
  }

  async transitionStatus(params: TransitionStatusParams): Promise<CreditRequestDetailRecord> {
    const item = this.items.find((i) => i.id === params.creditRequestId)!;
    const now = new Date();
    item.status = params.newStatus;
    item.updatedAt = now;

    if (params.analystId !== undefined) {
      item.analystId = params.analystId;
      if (params.analystId) {
        const analyst = await this.userRepo.findById(params.analystId);
        if (analyst) {
          item.analyst = {
            id: analyst.id,
            name: analyst.name,
            cpf: analyst.cpf,
            email: analyst.email,
            role: analyst.role,
          };
        }
      }
    }

    item.statusHistory.push({
      id: randomUUID(),
      creditRequestId: item.id,
      previousStatus: params.previousStatus,
      newStatus: params.newStatus,
      changedById: params.changedById,
      changedByLabel: params.changedByLabel,
      observation: params.observation,
      changedAt: now,
    });

    if (params.comment) {
      const author = await this.userRepo.findById(params.comment.authorId);
      item.comments.push({
        id: randomUUID(),
        creditRequestId: item.id,
        authorId: params.comment.authorId,
        authorName: author?.name ?? 'Usuário',
        authorRole: author?.role ?? 'CLIENTE',
        content: params.comment.content,
        createdAt: now,
      });
    }

    return structuredClone(item);
  }

  async updateRiskLevel(id: string, riskLevel: RiskLevel): Promise<CreditRequestDetailRecord> {
    const item = this.items.find((i) => i.id === id)!;
    item.riskLevel = riskLevel;
    item.updatedAt = new Date();
    return structuredClone(item);
  }

  async approveWithProposal(
    params: ApproveCreditRequestParams,
  ): Promise<CreditRequestDetailRecord> {
    const item = this.items.find((i) => i.id === params.creditRequestId)!;
    const now = new Date();
    item.status = 'APROVADA';
    item.analystId = params.analystId;
    item.approvedAt = params.approvedAt;
    item.expiresAt = params.expiresAt;
    item.updatedAt = now;

    const analyst = await this.userRepo.findById(params.analystId);
    if (analyst) {
      item.analyst = {
        id: analyst.id,
        name: analyst.name,
        cpf: analyst.cpf,
        email: analyst.email,
        role: analyst.role,
      };
    }

    item.proposal = {
      id: randomUUID(),
      creditRequestId: item.id,
      approvedAmountCents: params.approvedAmountCents,
      monthlyInterestRate: params.monthlyInterestRate,
      installments: params.installments,
      installmentAmountCents: params.installmentAmountCents,
      totalCostCents: params.totalCostCents,
      rejectionReason: null,
      decidedById: params.analystId,
      createdAt: now,
    };

    item.statusHistory.push({
      id: randomUUID(),
      creditRequestId: item.id,
      previousStatus: params.previousStatus,
      newStatus: 'APROVADA',
      changedById: params.analystId,
      changedByLabel: params.analystName,
      observation: params.observation,
      changedAt: now,
    });

    return structuredClone(item);
  }

  async rejectWithProposal(
    params: RejectCreditRequestParams,
  ): Promise<CreditRequestDetailRecord> {
    const item = this.items.find((i) => i.id === params.creditRequestId)!;
    const now = new Date();
    item.status = 'REPROVADA';
    item.analystId = params.analystId;
    item.updatedAt = now;

    item.proposal = {
      id: randomUUID(),
      creditRequestId: item.id,
      approvedAmountCents: null,
      monthlyInterestRate: null,
      installments: null,
      installmentAmountCents: null,
      totalCostCents: null,
      rejectionReason: params.rejectionReason,
      decidedById: params.analystId,
      createdAt: now,
    };

    item.statusHistory.push({
      id: randomUUID(),
      creditRequestId: item.id,
      previousStatus: params.previousStatus,
      newStatus: 'REPROVADA',
      changedById: params.analystId,
      changedByLabel: params.analystName,
      observation: params.rejectionReason,
      changedAt: now,
    });

    return structuredClone(item);
  }

  async addComment(params: {
    creditRequestId: string;
    authorId: string;
    content: string;
  }): Promise<CreditRequestDetailRecord> {
    const item = this.items.find((i) => i.id === params.creditRequestId)!;
    const author = await this.userRepo.findById(params.authorId);
    item.comments.push({
      id: randomUUID(),
      creditRequestId: item.id,
      authorId: params.authorId,
      authorName: author?.name ?? 'Usuário',
      authorRole: author?.role ?? 'CLIENTE',
      content: params.content,
      createdAt: new Date(),
    });
    return structuredClone(item);
  }

  async getDashboardMetrics(): Promise<DashboardMetrics> {
    const countByStatus: Record<CreditStatus, number> = {
      SOLICITADA: 0,
      EM_ANALISE: 0,
      PENDENTE_DOCUMENTACAO: 0,
      APROVADA: 0,
      REPROVADA: 0,
      CONTRATADA: 0,
      CANCELADA: 0,
    };
    const modalityMap = new Map<
      CreditModality,
      { count: number; totalRequestedCents: number; totalApprovedCents: number }
    >();

    let totalRequestedCents = 0;
    let totalApprovedCents = 0;
    let approvedOrContracted = 0;
    let decided = 0;

    for (const req of this.items) {
      countByStatus[req.status] += 1;
      const requested = Number(req.requestedAmountCents);
      totalRequestedCents += requested;

      const approved =
        (req.status === 'APROVADA' || req.status === 'CONTRATADA') &&
        req.proposal?.approvedAmountCents
          ? Number(req.proposal.approvedAmountCents)
          : 0;
      totalApprovedCents += approved;

      if (req.status === 'APROVADA' || req.status === 'CONTRATADA') {
        approvedOrContracted += 1;
        decided += 1;
      } else if (req.status === 'REPROVADA') {
        decided += 1;
      }

      const mod = modalityMap.get(req.modality) ?? {
        count: 0,
        totalRequestedCents: 0,
        totalApprovedCents: 0,
      };
      mod.count += 1;
      mod.totalRequestedCents += requested;
      mod.totalApprovedCents += approved;
      modalityMap.set(req.modality, mod);
    }

    return {
      totalRequestedCents,
      totalApprovedCents,
      approvalRatePercent:
        decided > 0 ? Number(((approvedOrContracted / decided) * 100).toFixed(2)) : 0,
      avgAnalysisTimeHours: decided > 0 ? 0.01 : 0,
      countByStatus,
      byModality: Array.from(modalityMap.entries()).map(([modality, stats]) => ({
        modality,
        ...stats,
      })),
    };
  }

  async findExpiredApproved(now: Date): Promise<CreditRequestRecord[]> {
    return this.items
      .filter((i) => i.status === 'APROVADA' && i.expiresAt && i.expiresAt < now)
      .map((i) => structuredClone(i));
  }
}

describe('Credit APIs Integration (Cliente, Analista, Histórico, Dashboard)', () => {
  let app: FastifyInstance;
  const userRepo = new InMemoryUserRepo();
  const creditRepo = new InMemoryCreditRequestRepo(userRepo);
  const passwordHasher = new Argon2PasswordHasher();

  let clientAToken = '';
  let clientBToken = '';
  let analystToken = '';

  beforeAll(async () => {
    app = await buildApp({
      userRepository: userRepo,
      creditRequestRepository: creditRepo,
      passwordHasher,
    });
    await app.ready();
  });

  beforeEach(async () => {
    creditRepo.clear();
    userRepo.clear();

    const passHash = await passwordHasher.hash('Secret123');
    await userRepo.create({
      name: 'Cliente A',
      cpf: '52998224725',
      email: 'clientea@liberaai.com',
      passwordHash: passHash,
      role: 'CLIENTE',
    });
    await userRepo.create({
      name: 'Cliente B',
      cpf: '11144477735',
      email: 'clienteb@liberaai.com',
      passwordHash: passHash,
      role: 'CLIENTE',
    });
    await userRepo.create({
      name: 'Analista Chefe',
      cpf: '39053344705',
      email: 'analista@liberaai.com',
      passwordHash: passHash,
      role: 'ANALISTA',
    });

    const loginA = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: 'clientea@liberaai.com', password: 'Secret123' },
    });
    clientAToken = loginA.json().accessToken;

    const loginB = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: 'clienteb@liberaai.com', password: 'Secret123' },
    });
    clientBToken = loginB.json().accessToken;

    const loginAnalyst = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: 'analista@liberaai.com', password: 'Secret123' },
    });
    analystToken = loginAnalyst.json().accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  it('completes full lifecycle: Simulate -> Request -> Assign -> Risk -> Request Doc -> Reply -> Approve -> Accept', async () => {
    // 1. Simular
    const simRes = await app.inject({
      method: 'POST',
      url: '/api/simulations',
      payload: {
        modality: 'EMPRESTIMO_PESSOAL',
        requestedAmountCents: 1_000_000,
        installments: 12,
        monthlyIncomeCents: 500_000,
      },
    });
    expect(simRes.statusCode).toBe(200);
    expect(simRes.json().incomeCommitmentAlert).toBe(false);

    // 2. Solicitar
    const createRes = await app.inject({
      method: 'POST',
      url: '/api/credit-requests',
      headers: { authorization: `Bearer ${clientAToken}` },
      payload: {
        modality: 'EMPRESTIMO_PESSOAL',
        purpose: 'Reforma residencial',
        requestedAmountCents: 1_000_000,
        installments: 12,
        monthlyIncomeCents: 500_000,
      },
    });
    expect(createRes.statusCode).toBe(201);
    const requestId = createRes.json().creditRequest.id;
    expect(createRes.json().creditRequest.status).toBe('SOLICITADA');
    expect(createRes.json().creditRequest.statusHistory).toHaveLength(1);

    // 3. Analista atribui (SOLICITADA -> EM_ANALISE)
    const assignRes = await app.inject({
      method: 'PATCH',
      url: `/api/analyst/credit-requests/${requestId}/assign`,
      headers: { authorization: `Bearer ${analystToken}` },
    });
    expect(assignRes.statusCode).toBe(200);
    expect(assignRes.json().creditRequest.status).toBe('EM_ANALISE');

    // 4. Classificar risco
    const riskRes = await app.inject({
      method: 'PATCH',
      url: `/api/analyst/credit-requests/${requestId}/risk`,
      headers: { authorization: `Bearer ${analystToken}` },
      payload: { riskLevel: 'BAIXO' },
    });
    expect(riskRes.statusCode).toBe(200);
    expect(riskRes.json().creditRequest.riskLevel).toBe('BAIXO');

    // 5. Pedir documentação (EM_ANALISE -> PENDENTE_DOCUMENTACAO)
    const docRes = await app.inject({
      method: 'PATCH',
      url: `/api/analyst/credit-requests/${requestId}/request-documents`,
      headers: { authorization: `Bearer ${analystToken}` },
      payload: { observation: 'Enviar holerite atualizado' },
    });
    expect(docRes.statusCode).toBe(200);
    expect(docRes.json().creditRequest.status).toBe('PENDENTE_DOCUMENTACAO');

    // 6. Cliente responde via comentário (PENDENTE_DOCUMENTACAO -> EM_ANALISE)
    const replyRes = await app.inject({
      method: 'POST',
      url: `/api/credit-requests/${requestId}/comments`,
      headers: { authorization: `Bearer ${clientAToken}` },
      payload: { content: 'Holerite enviado em anexo.' },
    });
    expect(replyRes.statusCode).toBe(201);
    expect(replyRes.json().creditRequest.status).toBe('EM_ANALISE');

    // 7. Aprovar com proposta (EM_ANALISE -> APROVADA) usando PriceCalculator
    const approveRes = await app.inject({
      method: 'PATCH',
      url: `/api/analyst/credit-requests/${requestId}/approve`,
      headers: { authorization: `Bearer ${analystToken}` },
      payload: {
        approvedAmountCents: 1_000_000,
        monthlyInterestRate: 0.02,
        installments: 12,
        observation: 'Aprovado conforme análise de renda',
      },
    });
    expect(approveRes.statusCode).toBe(200);
    expect(approveRes.json().creditRequest.status).toBe('APROVADA');
    expect(approveRes.json().creditRequest.proposal.installmentAmountCents).toBe(94_560);
    expect(approveRes.json().creditRequest.expiresAt).toBeTruthy();

    // 8. Cliente aceita proposta (APROVADA -> CONTRATADA)
    const acceptRes = await app.inject({
      method: 'PATCH',
      url: `/api/credit-requests/${requestId}/proposal/accept`,
      headers: { authorization: `Bearer ${clientAToken}` },
    });
    expect(acceptRes.statusCode).toBe(200);
    const finalReq = acceptRes.json().creditRequest;
    expect(finalReq.status).toBe('CONTRATADA');
    expect(finalReq.statusHistory.map((h: { newStatus: string }) => h.newStatus)).toEqual([
      'SOLICITADA',
      'EM_ANALISE',
      'PENDENTE_DOCUMENTACAO',
      'EM_ANALISE',
      'APROVADA',
      'CONTRATADA',
    ]);
  });

  it('rejects credit request with mandatory reason, logs immutable history, and populates dashboard', async () => {
    const createRes = await app.inject({
      method: 'POST',
      url: '/api/credit-requests',
      headers: { authorization: `Bearer ${clientAToken}` },
      payload: {
        modality: 'CREDITO_CONSIGNADO',
        purpose: 'Quitar dívidas',
        requestedAmountCents: 500_000,
        installments: 10,
        monthlyIncomeCents: 100_000,
      },
    });
    const requestId = createRes.json().creditRequest.id;

    await app.inject({
      method: 'PATCH',
      url: `/api/analyst/credit-requests/${requestId}/assign`,
      headers: { authorization: `Bearer ${analystToken}` },
    });

    // Reprovar sem motivo -> 400
    const badReject = await app.inject({
      method: 'PATCH',
      url: `/api/analyst/credit-requests/${requestId}/reject`,
      headers: { authorization: `Bearer ${analystToken}` },
      payload: { rejectionReason: '' },
    });
    expect(badReject.statusCode).toBe(400);

    // Reprovar com motivo -> 200
    const rejectRes = await app.inject({
      method: 'PATCH',
      url: `/api/analyst/credit-requests/${requestId}/reject`,
      headers: { authorization: `Bearer ${analystToken}` },
      payload: { rejectionReason: 'Comprometimento de renda superior a 30%' },
    });
    expect(rejectRes.statusCode).toBe(200);
    expect(rejectRes.json().creditRequest.status).toBe('REPROVADA');
    expect(rejectRes.json().creditRequest.proposal.rejectionReason).toBe(
      'Comprometimento de renda superior a 30%',
    );

    // Transição inválida após estado final REPROVADA -> 422
    const invalidAfterFinal = await app.inject({
      method: 'PATCH',
      url: `/api/analyst/credit-requests/${requestId}/approve`,
      headers: { authorization: `Bearer ${analystToken}` },
      payload: {
        approvedAmountCents: 500_000,
        monthlyInterestRate: 0.02,
        installments: 10,
      },
    });
    expect(invalidAfterFinal.statusCode).toBe(422);
    expect(invalidAfterFinal.json().code).toBe('INVALID_STATUS_TRANSITION');

    // Dashboard e listagem com CPF mascarado
    const listRes = await app.inject({
      method: 'GET',
      url: '/api/analyst/credit-requests?incomeAlert=true',
      headers: { authorization: `Bearer ${analystToken}` },
    });
    expect(listRes.statusCode).toBe(200);
    expect(listRes.json().items).toHaveLength(1);
    expect(listRes.json().items[0].client.cpf).toBe('***.982.247-**');

    const dashRes = await app.inject({
      method: 'GET',
      url: '/api/analyst/dashboard',
      headers: { authorization: `Bearer ${analystToken}` },
    });
    expect(dashRes.statusCode).toBe(200);
    expect(dashRes.json().totalRequestedCents).toBe(500_000);
    expect(dashRes.json().countByStatus.REPROVADA).toBe(1);
  });

  it('blocks IDOR (Cliente B accessing Cliente A) and blocks Cliente on Analyst routes with 403', async () => {
    const createRes = await app.inject({
      method: 'POST',
      url: '/api/credit-requests',
      headers: { authorization: `Bearer ${clientAToken}` },
      payload: {
        modality: 'FINANCIAMENTO_VEICULO',
        purpose: 'Compra de veículo',
        requestedAmountCents: 2_000_000,
        installments: 24,
        monthlyIncomeCents: 800_000,
      },
    });
    const requestId = createRes.json().creditRequest.id;

    // Cliente B tentando ver detalhe do Cliente A -> 403
    const idorGet = await app.inject({
      method: 'GET',
      url: `/api/credit-requests/${requestId}`,
      headers: { authorization: `Bearer ${clientBToken}` },
    });
    expect(idorGet.statusCode).toBe(403);

    // Cliente B tentando cancelar solicitação do Cliente A -> 403
    const idorCancel = await app.inject({
      method: 'PATCH',
      url: `/api/credit-requests/${requestId}/cancel`,
      headers: { authorization: `Bearer ${clientBToken}` },
      payload: { observation: 'Tentativa indevida' },
    });
    expect(idorCancel.statusCode).toBe(403);

    // Cliente tentando chamar rotas do analista -> 403
    const analystList = await app.inject({
      method: 'GET',
      url: '/api/analyst/credit-requests',
      headers: { authorization: `Bearer ${clientAToken}` },
    });
    expect(analystList.statusCode).toBe(403);

    const analystDash = await app.inject({
      method: 'GET',
      url: '/api/analyst/dashboard',
      headers: { authorization: `Bearer ${clientAToken}` },
    });
    expect(analystDash.statusCode).toBe(403);
  });

  it.skipIf(!process.env.RUN_PG_TRIGGER_TESTS)(
    'blocks UPDATE/DELETE on status_history via trigger and blocks deleting user referenced only by status_history (23503 status_history_changed_by_id_fkey)',
    async () => {
      const uniqueCpf = () =>
        String(Math.floor(10_000_000_000 + Math.random() * 89_999_999_999));

      const client = await prisma.user.create({
        data: {
          name: 'PG Trigger Client',
          cpf: uniqueCpf(),
          email: `pg-client-${randomUUID()}@liberaai.com`,
          passwordHash: 'hash',
          role: 'CLIENTE',
        },
      });
      const historyChanger = await prisma.user.create({
        data: {
          name: 'PG History Changer',
          cpf: uniqueCpf(),
          email: `pg-changer-${randomUUID()}@liberaai.com`,
          passwordHash: 'hash',
          role: 'ANALISTA',
        },
      });
      const creditReq = await prisma.creditRequest.create({
        data: {
          clientId: client.id,
          modality: 'EMPRESTIMO_PESSOAL',
          purpose: 'Teste trigger e FK RESTRICT',
          requestedAmountCents: 100_000n,
          installments: 12,
          monthlyIncomeCents: 500_000n,
          estimatedInterestRate: 0.02,
          estimatedInstallmentCents: 9_456n,
          totalCostCents: 113_472n,
          incomeCommitmentRatio: 0.0189,
          incomeCommitmentAlert: false,
          status: 'EM_ANALISE',
        },
      });
      await prisma.statusHistory.create({
        data: {
          creditRequestId: creditReq.id,
          previousStatus: 'SOLICITADA',
          newStatus: 'EM_ANALISE',
          changedById: historyChanger.id,
          changedByLabel: historyChanger.name,
          observation: 'Teste de imutabilidade e FK RESTRICT',
        },
      });

      await expect(
        prisma.$executeRawUnsafe(`UPDATE "status_history" SET observation = 'tampered'`),
      ).rejects.toThrow();

      await expect(
        prisma.$executeRawUnsafe(`DELETE FROM "status_history"`),
      ).rejects.toThrow();

      let fkError: unknown;
      try {
        await prisma.$executeRaw`DELETE FROM "users" WHERE id = ${historyChanger.id}::uuid`;
      } catch (err) {
        fkError = err;
      }

      expect(fkError).toBeDefined();
      const serializedError = JSON.stringify(fkError, (_k, v) =>
        typeof v === 'bigint' ? v.toString() : v,
      ) + String(fkError);
      expect(serializedError).toContain('23503');
      expect(serializedError).toContain('status_history_changed_by_id_fkey');
    },
  );
});
