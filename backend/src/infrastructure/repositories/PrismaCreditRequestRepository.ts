import type { Prisma, PrismaClient } from '@prisma/client';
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
} from '../../application/interfaces/ICreditRequestRepository.js';
import type { CreditModality, CreditStatus, RiskLevel } from '../../domain/enums.js';

const USER_SUMMARY_SELECT = {
  id: true,
  name: true,
  cpf: true,
  email: true,
  role: true,
} as const;

const DETAIL_INCLUDE = {
  client: { select: USER_SUMMARY_SELECT },
  analyst: { select: USER_SUMMARY_SELECT },
  proposal: true,
  attachments: { orderBy: { createdAt: 'asc' as const } },
  comments: {
    include: { author: { select: { name: true, role: true } } },
    orderBy: { createdAt: 'asc' as const },
  },
  statusHistory: { orderBy: { changedAt: 'asc' as const } },
} as const;

type PrismaDetailPayload = Prisma.CreditRequestGetPayload<{
  include: typeof DETAIL_INCLUDE;
}>;

type PrismaSummaryPayload = Prisma.CreditRequestGetPayload<{
  include: {
    client: { select: typeof USER_SUMMARY_SELECT };
    analyst: { select: typeof USER_SUMMARY_SELECT };
  };
}>;

function mapSummary(row: PrismaSummaryPayload): CreditRequestRecord {
  return {
    id: row.id,
    clientId: row.clientId,
    analystId: row.analystId,
    modality: row.modality,
    purpose: row.purpose,
    requestedAmountCents: row.requestedAmountCents,
    installments: row.installments,
    monthlyIncomeCents: row.monthlyIncomeCents,
    estimatedInterestRate: Number(row.estimatedInterestRate),
    estimatedInstallmentCents: row.estimatedInstallmentCents,
    totalCostCents: row.totalCostCents,
    incomeCommitmentRatio: Number(row.incomeCommitmentRatio),
    incomeCommitmentAlert: row.incomeCommitmentAlert,
    riskLevel: row.riskLevel,
    status: row.status,
    approvedAt: row.approvedAt,
    expiresAt: row.expiresAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    client: row.client,
    analyst: row.analyst,
  };
}

function mapDetail(row: PrismaDetailPayload): CreditRequestDetailRecord {
  return {
    ...mapSummary(row),
    proposal: row.proposal
      ? {
          id: row.proposal.id,
          creditRequestId: row.proposal.creditRequestId,
          approvedAmountCents: row.proposal.approvedAmountCents,
          monthlyInterestRate:
            row.proposal.monthlyInterestRate !== null
              ? Number(row.proposal.monthlyInterestRate)
              : null,
          installments: row.proposal.installments,
          installmentAmountCents: row.proposal.installmentAmountCents,
          totalCostCents: row.proposal.totalCostCents,
          rejectionReason: row.proposal.rejectionReason,
          decidedById: row.proposal.decidedById,
          createdAt: row.proposal.createdAt,
        }
      : null,
    attachments: row.attachments.map((att) => ({
      id: att.id,
      creditRequestId: att.creditRequestId,
      uploadedById: att.uploadedById,
      docType: att.docType,
      storageKey: att.storageKey,
      originalName: att.originalName,
      mimeType: att.mimeType,
      sizeBytes: att.sizeBytes,
      createdAt: att.createdAt,
    })),
    comments: row.comments.map((c) => ({
      id: c.id,
      creditRequestId: c.creditRequestId,
      authorId: c.authorId,
      authorName: c.author.name,
      authorRole: c.author.role,
      content: c.content,
      createdAt: c.createdAt,
    })),
    statusHistory: row.statusHistory.map((h) => ({
      id: h.id,
      creditRequestId: h.creditRequestId,
      previousStatus: h.previousStatus,
      newStatus: h.newStatus,
      changedById: h.changedById,
      changedByLabel: h.changedByLabel,
      observation: h.observation,
      changedAt: h.changedAt,
    })),
  };
}

export class PrismaCreditRequestRepository implements ICreditRequestRepository {
  constructor(private readonly prisma: PrismaClient) {}

  public async createWithInitialHistory(
    data: CreateCreditRequestData,
  ): Promise<CreditRequestDetailRecord> {
    const created = await this.prisma.$transaction(async (tx) => {
      const req = await tx.creditRequest.create({
        data: {
          clientId: data.clientId,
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
          status: 'SOLICITADA',
        },
      });

      await tx.statusHistory.create({
        data: {
          creditRequestId: req.id,
          previousStatus: null,
          newStatus: 'SOLICITADA',
          changedById: data.clientId,
          changedByLabel: data.changedByLabel,
          observation: data.initialObservation,
        },
      });

      return tx.creditRequest.findUniqueOrThrow({
        where: { id: req.id },
        include: DETAIL_INCLUDE,
      });
    });

    return mapDetail(created);
  }

  public async findById(id: string): Promise<CreditRequestDetailRecord | null> {
    const row = await this.prisma.creditRequest.findUnique({
      where: { id },
      include: DETAIL_INCLUDE,
    });
    return row ? mapDetail(row) : null;
  }

  public async list(filters: ListCreditRequestsFilters): Promise<PaginatedCreditRequests> {
    const where: Prisma.CreditRequestWhereInput = {};

    if (filters.clientId) where.clientId = filters.clientId;
    if (filters.modality) where.modality = filters.modality;
    if (filters.status) where.status = filters.status;
    if (filters.riskLevel) where.riskLevel = filters.riskLevel;
    if (filters.incomeAlert !== undefined) where.incomeCommitmentAlert = filters.incomeAlert;

    if (filters.minAmountCents !== undefined || filters.maxAmountCents !== undefined) {
      where.requestedAmountCents = {};
      if (filters.minAmountCents !== undefined) {
        where.requestedAmountCents.gte = filters.minAmountCents;
      }
      if (filters.maxAmountCents !== undefined) {
        where.requestedAmountCents.lte = filters.maxAmountCents;
      }
    }

    const skip = (filters.page - 1) * filters.limit;

    const [rows, total] = await Promise.all([
      this.prisma.creditRequest.findMany({
        where,
        include: {
          client: { select: USER_SUMMARY_SELECT },
          analyst: { select: USER_SUMMARY_SELECT },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: filters.limit,
      }),
      this.prisma.creditRequest.count({ where }),
    ]);

    return {
      items: rows.map(mapSummary),
      total,
      page: filters.page,
      limit: filters.limit,
    };
  }

  public async transitionStatus(
    params: TransitionStatusParams,
  ): Promise<CreditRequestDetailRecord> {
    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.creditRequest.update({
        where: { id: params.creditRequestId },
        data: {
          status: params.newStatus,
          ...(params.analystId !== undefined ? { analystId: params.analystId } : {}),
        },
      });

      await tx.statusHistory.create({
        data: {
          creditRequestId: params.creditRequestId,
          previousStatus: params.previousStatus,
          newStatus: params.newStatus,
          changedById: params.changedById,
          changedByLabel: params.changedByLabel,
          observation: params.observation,
        },
      });

      if (params.comment) {
        await tx.comment.create({
          data: {
            creditRequestId: params.creditRequestId,
            authorId: params.comment.authorId,
            content: params.comment.content,
          },
        });
      }

      return tx.creditRequest.findUniqueOrThrow({
        where: { id: params.creditRequestId },
        include: DETAIL_INCLUDE,
      });
    });

    return mapDetail(updated);
  }

  public async updateRiskLevel(
    id: string,
    riskLevel: RiskLevel,
  ): Promise<CreditRequestDetailRecord> {
    const updated = await this.prisma.creditRequest.update({
      where: { id },
      data: { riskLevel },
      include: DETAIL_INCLUDE,
    });
    return mapDetail(updated);
  }

  public async approveWithProposal(
    params: ApproveCreditRequestParams,
  ): Promise<CreditRequestDetailRecord> {
    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.creditRequest.update({
        where: { id: params.creditRequestId },
        data: {
          status: 'APROVADA',
          analystId: params.analystId,
          approvedAt: params.approvedAt,
          expiresAt: params.expiresAt,
        },
      });

      await tx.proposal.upsert({
        where: { creditRequestId: params.creditRequestId },
        create: {
          creditRequestId: params.creditRequestId,
          approvedAmountCents: params.approvedAmountCents,
          monthlyInterestRate: params.monthlyInterestRate,
          installments: params.installments,
          installmentAmountCents: params.installmentAmountCents,
          totalCostCents: params.totalCostCents,
          decidedById: params.analystId,
        },
        update: {
          approvedAmountCents: params.approvedAmountCents,
          monthlyInterestRate: params.monthlyInterestRate,
          installments: params.installments,
          installmentAmountCents: params.installmentAmountCents,
          totalCostCents: params.totalCostCents,
          rejectionReason: null,
          decidedById: params.analystId,
        },
      });

      await tx.statusHistory.create({
        data: {
          creditRequestId: params.creditRequestId,
          previousStatus: params.previousStatus,
          newStatus: 'APROVADA',
          changedById: params.analystId,
          changedByLabel: params.analystName,
          observation: params.observation,
        },
      });

      return tx.creditRequest.findUniqueOrThrow({
        where: { id: params.creditRequestId },
        include: DETAIL_INCLUDE,
      });
    });

    return mapDetail(updated);
  }

  public async rejectWithProposal(
    params: RejectCreditRequestParams,
  ): Promise<CreditRequestDetailRecord> {
    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.creditRequest.update({
        where: { id: params.creditRequestId },
        data: {
          status: 'REPROVADA',
          analystId: params.analystId,
        },
      });

      await tx.proposal.upsert({
        where: { creditRequestId: params.creditRequestId },
        create: {
          creditRequestId: params.creditRequestId,
          rejectionReason: params.rejectionReason,
          decidedById: params.analystId,
        },
        update: {
          rejectionReason: params.rejectionReason,
          decidedById: params.analystId,
        },
      });

      await tx.statusHistory.create({
        data: {
          creditRequestId: params.creditRequestId,
          previousStatus: params.previousStatus,
          newStatus: 'REPROVADA',
          changedById: params.analystId,
          changedByLabel: params.analystName,
          observation: params.rejectionReason,
        },
      });

      return tx.creditRequest.findUniqueOrThrow({
        where: { id: params.creditRequestId },
        include: DETAIL_INCLUDE,
      });
    });

    return mapDetail(updated);
  }

  public async addComment(params: {
    creditRequestId: string;
    authorId: string;
    content: string;
  }): Promise<CreditRequestDetailRecord> {
    await this.prisma.comment.create({
      data: {
        creditRequestId: params.creditRequestId,
        authorId: params.authorId,
        content: params.content,
      },
    });

    const row = await this.prisma.creditRequest.findUniqueOrThrow({
      where: { id: params.creditRequestId },
      include: DETAIL_INCLUDE,
    });
    return mapDetail(row);
  }

  public async getDashboardMetrics(): Promise<DashboardMetrics> {
    const requests = await this.prisma.creditRequest.findMany({
      include: { proposal: true },
    });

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
    let approvedOrContractedCount = 0;
    let decidedCount = 0;
    let totalDecisionHours = 0;
    let decisionTimeSamples = 0;

    for (const req of requests) {
      countByStatus[req.status] += 1;
      const requested = Number(req.requestedAmountCents);
      totalRequestedCents += requested;

      const approvedAmount =
        (req.status === 'APROVADA' || req.status === 'CONTRATADA') &&
        req.proposal?.approvedAmountCents
          ? Number(req.proposal.approvedAmountCents)
          : 0;
      totalApprovedCents += approvedAmount;

      if (req.status === 'APROVADA' || req.status === 'CONTRATADA') {
        approvedOrContractedCount += 1;
        decidedCount += 1;
      } else if (req.status === 'REPROVADA') {
        decidedCount += 1;
      }

      if (req.proposal) {
        const diffMs = req.proposal.createdAt.getTime() - req.createdAt.getTime();
        totalDecisionHours += Math.max(0, diffMs / (1000 * 60 * 60));
        decisionTimeSamples += 1;
      }

      const currentMod = modalityMap.get(req.modality) ?? {
        count: 0,
        totalRequestedCents: 0,
        totalApprovedCents: 0,
      };
      currentMod.count += 1;
      currentMod.totalRequestedCents += requested;
      currentMod.totalApprovedCents += approvedAmount;
      modalityMap.set(req.modality, currentMod);
    }

    const approvalRatePercent =
      decidedCount > 0
        ? Number(((approvedOrContractedCount / decidedCount) * 100).toFixed(2))
        : 0;

    const avgAnalysisTimeHours =
      decisionTimeSamples > 0
        ? Number((totalDecisionHours / decisionTimeSamples).toFixed(2))
        : 0;

    const byModality = Array.from(modalityMap.entries()).map(([modality, stats]) => ({
      modality,
      ...stats,
    }));

    return {
      totalRequestedCents,
      totalApprovedCents,
      approvalRatePercent,
      avgAnalysisTimeHours,
      countByStatus,
      byModality,
    };
  }

  public async findExpiredApproved(now: Date): Promise<CreditRequestRecord[]> {
    const rows = await this.prisma.creditRequest.findMany({
      where: {
        status: 'APROVADA',
        expiresAt: { lt: now },
      },
      include: {
        client: { select: USER_SUMMARY_SELECT },
        analyst: { select: USER_SUMMARY_SELECT },
      },
    });
    return rows.map(mapSummary);
  }
}
