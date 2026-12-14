import { randomUUID } from 'node:crypto';
import { Readable } from 'node:stream';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type {
  CreateAttachmentInput,
  IAttachmentRepository,
} from '../../src/application/interfaces/IAttachmentRepository.js';
import type {
  ApproveCreditRequestParams,
  AttachmentRecord,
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
  IStorageService,
  StorageStreamResult,
  UploadObjectParams,
} from '../../src/application/interfaces/IStorageService.js';
import type {
  CreateUserInput,
  IUserRepository,
  UserRecord,
} from '../../src/application/interfaces/IUserRepository.js';
import {
  ExpireOverdueProposalsUseCase,
  PROPOSAL_EXPIRATION_OBSERVATION,
} from '../../src/application/use-cases/credit/ExpireOverdueProposalsUseCase.js';
import type { RiskLevel } from '../../src/domain/enums.js';
import { Argon2PasswordHasher } from '../../src/infrastructure/security/Argon2PasswordHasher.js';
import { buildApp } from '../../src/presentation/app.js';

class InMemoryUserRepo implements IUserRepository {
  public readonly users: UserRecord[] = [];
  clear() {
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

class InMemoryStorageService implements IStorageService {
  private readonly objects = new Map<string, { body: Buffer; contentType: string }>();
  clear() {
    this.objects.clear();
  }
  async upload(params: UploadObjectParams): Promise<void> {
    this.objects.set(params.key, { body: params.body, contentType: params.contentType });
  }
  async getObjectStream(key: string): Promise<StorageStreamResult> {
    const obj = this.objects.get(key);
    if (!obj) throw new Error('Not found');
    return { stream: Readable.from(obj.body), contentType: obj.contentType };
  }
}

class InMemoryAttachmentRepo implements IAttachmentRepository {
  public readonly attachments: AttachmentRecord[] = [];
  clear() {
    this.attachments.length = 0;
  }
  async create(data: CreateAttachmentInput): Promise<AttachmentRecord> {
    const rec: AttachmentRecord = { id: randomUUID(), ...data, createdAt: new Date() };
    this.attachments.push(rec);
    return rec;
  }
  async findByIdAndCreditRequest(attachmentId: string, creditRequestId: string) {
    return (
      this.attachments.find(
        (a) => a.id === attachmentId && a.creditRequestId === creditRequestId,
      ) ?? null
    );
  }
}

class InMemoryCreditRepo implements ICreditRequestRepository {
  public readonly items: CreditRequestDetailRecord[] = [];
  constructor(private readonly userRepo: InMemoryUserRepo) {}
  clear() {
    this.items.length = 0;
  }
  async createWithInitialHistory(data: CreateCreditRequestData): Promise<CreditRequestDetailRecord> {
    const client = (await this.userRepo.findById(data.clientId))!;
    const now = new Date();
    const id = randomUUID();
    const rec: CreditRequestDetailRecord = {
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
      client: { id: client.id, name: client.name, cpf: client.cpf, email: client.email, role: client.role },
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
    this.items.push(rec);
    return structuredClone(rec);
  }
  async findById(id: string) {
    const found = this.items.find((i) => i.id === id);
    return found ? structuredClone(found) : null;
  }
  async list(filters: ListCreditRequestsFilters): Promise<PaginatedCreditRequests> {
    const filtered = filters.clientId
      ? this.items.filter((i) => i.clientId === filters.clientId)
      : this.items;
    return { items: filtered, total: filtered.length, page: filters.page, limit: filters.limit };
  }
  async transitionStatus(params: TransitionStatusParams): Promise<CreditRequestDetailRecord> {
    const item = this.items.find((i) => i.id === params.creditRequestId)!;
    item.status = params.newStatus;
    item.updatedAt = new Date();
    item.statusHistory.push({
      id: randomUUID(),
      creditRequestId: item.id,
      previousStatus: params.previousStatus,
      newStatus: params.newStatus,
      changedById: params.changedById,
      changedByLabel: params.changedByLabel,
      observation: params.observation,
      changedAt: new Date(),
    });
    return structuredClone(item);
  }
  async updateRiskLevel(id: string, riskLevel: RiskLevel) {
    const item = this.items.find((i) => i.id === id)!;
    item.riskLevel = riskLevel;
    return structuredClone(item);
  }
  async approveWithProposal(params: ApproveCreditRequestParams) {
    const item = this.items.find((i) => i.id === params.creditRequestId)!;
    item.status = 'APROVADA';
    item.approvedAt = params.approvedAt;
    item.expiresAt = params.expiresAt;
    return structuredClone(item);
  }
  async rejectWithProposal(params: RejectCreditRequestParams) {
    const item = this.items.find((i) => i.id === params.creditRequestId)!;
    item.status = 'REPROVADA';
    return structuredClone(item);
  }
  async addComment(params: { creditRequestId: string; authorId: string; content: string }) {
    return (await this.findById(params.creditRequestId))!;
  }
  async getDashboardMetrics(): Promise<DashboardMetrics> {
    throw new Error('Not used');
  }
  async findExpiredApproved(now: Date): Promise<CreditRequestRecord[]> {
    return this.items
      .filter((i) => i.status === 'APROVADA' && i.expiresAt !== null && i.expiresAt < now)
      .map((i) => structuredClone(i));
  }
}

function buildMultipartPayload(params: {
  fieldName?: string;
  filename: string;
  mimeType: string;
  content: Buffer;
  docType?: string;
}) {
  const boundary = '----LiberaAiTestBoundary12345';
  const parts: Buffer[] = [];
  if (params.docType) {
    parts.push(
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="docType"\r\n\r\n${params.docType}\r\n`,
      ),
    );
  }
  parts.push(
    Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="${params.fieldName ?? 'file'}"; filename="${params.filename}"\r\nContent-Type: ${params.mimeType}\r\n\r\n`,
    ),
  );
  parts.push(params.content);
  parts.push(Buffer.from(`\r\n--${boundary}--\r\n`));

  return {
    headers: { 'content-type': `multipart/form-data; boundary=${boundary}` },
    payload: Buffer.concat(parts),
  };
}

describe('Storage (Upload/Download) & 7-Day Proposal Expiration', () => {
  let app: FastifyInstance;
  const userRepo = new InMemoryUserRepo();
  const creditRepo = new InMemoryCreditRepo(userRepo);
  const attachmentRepo = new InMemoryAttachmentRepo();
  const storageService = new InMemoryStorageService();
  const passwordHasher = new Argon2PasswordHasher();

  let clientAToken = '';
  let clientBToken = '';
  let analystToken = '';

  beforeAll(async () => {
    app = await buildApp({
      userRepository: userRepo,
      creditRequestRepository: creditRepo,
      attachmentRepository: attachmentRepo,
      storageService,
      passwordHasher,
    });
    await app.ready();
  });

  beforeEach(async () => {
    userRepo.clear();
    creditRepo.clear();
    attachmentRepo.clear();
    storageService.clear();

    const hash = await passwordHasher.hash('Secret123');
    await userRepo.create({
      name: 'Cliente A',
      cpf: '52998224725',
      email: 'a@liberaai.com',
      passwordHash: hash,
      role: 'CLIENTE',
    });
    await userRepo.create({
      name: 'Cliente B',
      cpf: '11144477735',
      email: 'b@liberaai.com',
      passwordHash: hash,
      role: 'CLIENTE',
    });
    await userRepo.create({
      name: 'Analista',
      cpf: '39053344705',
      email: 'analista@liberaai.com',
      passwordHash: hash,
      role: 'ANALISTA',
    });

    clientAToken = (
      await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: { email: 'a@liberaai.com', password: 'Secret123' },
      })
    ).json().accessToken;

    clientBToken = (
      await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: { email: 'b@liberaai.com', password: 'Secret123' },
      })
    ).json().accessToken;

    analystToken = (
      await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: { email: 'analista@liberaai.com', password: 'Secret123' },
      })
    ).json().accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  it('validates file type, max size (5MB), and enforces protected download', async () => {
    const createRes = await app.inject({
      method: 'POST',
      url: '/api/credit-requests',
      headers: { authorization: `Bearer ${clientAToken}` },
      payload: {
        modality: 'EMPRESTIMO_PESSOAL',
        purpose: 'Despesas médicas',
        requestedAmountCents: 500_000,
        installments: 12,
        monthlyIncomeCents: 400_000,
      },
    });
    const reqId = createRes.json().creditRequest.id;

    // 1. Tipo inválido (.txt) -> 422
    const invalidType = buildMultipartPayload({
      filename: 'virus.txt',
      mimeType: 'text/plain',
      content: Buffer.from('hello'),
      docType: 'IDENTIDADE',
    });
    const invalidRes = await app.inject({
      method: 'POST',
      url: `/api/credit-requests/${reqId}/attachments`,
      headers: { authorization: `Bearer ${clientAToken}`, ...invalidType.headers },
      payload: invalidType.payload,
    });
    expect(invalidRes.statusCode).toBe(422);
    expect(invalidRes.json().code).toBe('INVALID_FILE_TYPE');

    // 1b. Tipo MIME falsificado (declara PDF mas bytes não são %PDF-) -> 422 INVALID_FILE_SIGNATURE
    const spoofedPdf = buildMultipartPayload({
      filename: 'spoofed.pdf',
      mimeType: 'application/pdf',
      content: Buffer.from('MZ-fake-executable-content'),
      docType: 'IDENTIDADE',
    });
    const spoofedRes = await app.inject({
      method: 'POST',
      url: `/api/credit-requests/${reqId}/attachments`,
      headers: { authorization: `Bearer ${clientAToken}`, ...spoofedPdf.headers },
      payload: spoofedPdf.payload,
    });
    expect(spoofedRes.statusCode).toBe(422);
    expect(spoofedRes.json().code).toBe('INVALID_FILE_SIGNATURE');

    // 2. Tamanho > 5MB -> 413
    const tooLarge = buildMultipartPayload({
      filename: 'huge.pdf',
      mimeType: 'application/pdf',
      content: Buffer.alloc(5 * 1024 * 1024 + 1024, 0x25),
      docType: 'RENDA',
    });
    const largeRes = await app.inject({
      method: 'POST',
      url: `/api/credit-requests/${reqId}/attachments`,
      headers: { authorization: `Bearer ${clientAToken}`, ...tooLarge.headers },
      payload: tooLarge.payload,
    });
    expect(largeRes.statusCode).toBe(413);

    // 3. Upload válido (PDF) com tentativa de path traversal no nome -> sanitizado -> 201
    const pdfBytes = Buffer.from('%PDF-1.4 sample content');
    const validUpload = buildMultipartPayload({
      filename: '../../etc/holerite.pdf',
      mimeType: 'application/pdf',
      content: pdfBytes,
      docType: 'RENDA',
    });
    const uploadRes = await app.inject({
      method: 'POST',
      url: `/api/credit-requests/${reqId}/attachments`,
      headers: { authorization: `Bearer ${clientAToken}`, ...validUpload.headers },
      payload: validUpload.payload,
    });
    expect(uploadRes.statusCode).toBe(201);
    expect(uploadRes.json().attachment.originalName).toBe('holerite.pdf');
    const attachmentId = uploadRes.json().attachment.id;

    // 4. Download sem token -> 401
    const unauthDownload = await app.inject({
      method: 'GET',
      url: `/api/credit-requests/${reqId}/attachments/${attachmentId}/download`,
    });
    expect(unauthDownload.statusCode).toBe(401);

    // 5. Download por Cliente B -> 403
    const idorDownload = await app.inject({
      method: 'GET',
      url: `/api/credit-requests/${reqId}/attachments/${attachmentId}/download`,
      headers: { authorization: `Bearer ${clientBToken}` },
    });
    expect(idorDownload.statusCode).toBe(403);

    // 6. Download pelo dono e pelo analista -> 200
    const ownerDownload = await app.inject({
      method: 'GET',
      url: `/api/credit-requests/${reqId}/attachments/${attachmentId}/download`,
      headers: { authorization: `Bearer ${clientAToken}` },
    });
    expect(ownerDownload.statusCode).toBe(200);
    expect(ownerDownload.headers['x-content-type-options']).toBe('nosniff');
    expect(ownerDownload.rawPayload.equals(pdfBytes)).toBe(true);

    const analystDownload = await app.inject({
      method: 'GET',
      url: `/api/credit-requests/${reqId}/attachments/${attachmentId}/download`,
      headers: { authorization: `Bearer ${analystToken}` },
    });
    expect(analystDownload.statusCode).toBe(200);
    expect(analystDownload.rawPayload.equals(pdfBytes)).toBe(true);
  });

  it('expires overdue approved proposals (>7 days) via Cron UseCase and lazy check', async () => {
    // Cria 2 solicitações e coloca ambas como APROVADA (1 expirada, 1 válida)
    const r1 = await app.inject({
      method: 'POST',
      url: '/api/credit-requests',
      headers: { authorization: `Bearer ${clientAToken}` },
      payload: {
        modality: 'EMPRESTIMO_PESSOAL',
        purpose: 'Teste expirada cron',
        requestedAmountCents: 300_000,
        installments: 6,
        monthlyIncomeCents: 500_000,
      },
    });
    const expiredId = r1.json().creditRequest.id;

    const r2 = await app.inject({
      method: 'POST',
      url: '/api/credit-requests',
      headers: { authorization: `Bearer ${clientAToken}` },
      payload: {
        modality: 'CREDITO_CONSIGNADO',
        purpose: 'Teste válida',
        requestedAmountCents: 300_000,
        installments: 6,
        monthlyIncomeCents: 500_000,
      },
    });
    const validId = r2.json().creditRequest.id;

    const r3 = await app.inject({
      method: 'POST',
      url: '/api/credit-requests',
      headers: { authorization: `Bearer ${clientAToken}` },
      payload: {
        modality: 'ANTECIPACAO_FGTS',
        purpose: 'Teste expirada lazy',
        requestedAmountCents: 300_000,
        installments: 6,
        monthlyIncomeCents: 500_000,
      },
    });
    const lazyExpiredId = r3.json().creditRequest.id;

    // Simula aprovação direta com datas no passado/futuro
    const eightDaysAgo = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000);
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);

    creditRepo.items[0]!.status = 'APROVADA';
    creditRepo.items[0]!.approvedAt = eightDaysAgo;
    creditRepo.items[0]!.expiresAt = yesterday;

    creditRepo.items[1]!.status = 'APROVADA';
    creditRepo.items[1]!.approvedAt = new Date();
    creditRepo.items[1]!.expiresAt = tomorrow;

    // 1. Executa ExpireOverdueProposalsUseCase (Cron) -> expira apenas r1
    const expireUseCase = new ExpireOverdueProposalsUseCase(creditRepo);
    const cronResult = await expireUseCase.execute();
    expect(cronResult.expiredCount).toBe(1);

    const updatedR1 = await creditRepo.findById(expiredId);
    expect(updatedR1?.status).toBe('CANCELADA');
    const lastHist = updatedR1?.statusHistory[updatedR1.statusHistory.length - 1];
    expect(lastHist?.changedByLabel).toBe('Sistema');
    expect(lastHist?.observation).toBe(PROPOSAL_EXPIRATION_OBSERVATION);

    const updatedR2 = await creditRepo.findById(validId);
    expect(updatedR2?.status).toBe('APROVADA');

    // 2. Lazy check ao tentar aceitar proposta expirada (r3) -> 422 PROPOSAL_EXPIRED e cancela
    creditRepo.items[2]!.status = 'APROVADA';
    creditRepo.items[2]!.approvedAt = eightDaysAgo;
    creditRepo.items[2]!.expiresAt = yesterday;

    const acceptExpiredRes = await app.inject({
      method: 'PATCH',
      url: `/api/credit-requests/${lazyExpiredId}/proposal/accept`,
      headers: { authorization: `Bearer ${clientAToken}` },
    });
    expect(acceptExpiredRes.statusCode).toBe(422);
    expect(acceptExpiredRes.json().code).toBe('PROPOSAL_EXPIRED');

    const updatedR3 = await creditRepo.findById(lazyExpiredId);
    expect(updatedR3?.status).toBe('CANCELADA');
  });
});
