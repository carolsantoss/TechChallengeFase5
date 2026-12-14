import { LgpdMasker } from '../../domain/services/LgpdMasker.js';
import type {
  CreditRequestDetailRecord,
  CreditRequestRecord,
} from '../interfaces/ICreditRequestRepository.js';

export class CreditRequestPresenter {
  public static toSummary(record: CreditRequestRecord) {
    return {
      id: record.id,
      modality: record.modality,
      purpose: record.purpose,
      requestedAmountCents: Number(record.requestedAmountCents),
      installments: record.installments,
      monthlyIncomeMasked: LgpdMasker.maskIncome(record.monthlyIncomeCents, false),
      estimatedInterestRate: record.estimatedInterestRate,
      estimatedInstallmentCents: Number(record.estimatedInstallmentCents),
      totalCostCents: Number(record.totalCostCents),
      incomeCommitmentRatio: record.incomeCommitmentRatio,
      incomeCommitmentAlert: record.incomeCommitmentAlert,
      riskLevel: record.riskLevel,
      status: record.status,
      approvedAt: record.approvedAt ? record.approvedAt.toISOString() : null,
      expiresAt: record.expiresAt ? record.expiresAt.toISOString() : null,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
      client: {
        id: record.client.id,
        name: record.client.name,
        cpf: LgpdMasker.maskCpf(record.client.cpf),
      },
      analyst: record.analyst
        ? {
            id: record.analyst.id,
            name: record.analyst.name,
          }
        : null,
    };
  }

  public static toDetail(record: CreditRequestDetailRecord) {
    return {
      ...CreditRequestPresenter.toSummary(record),
      monthlyIncomeCents: Number(record.monthlyIncomeCents),
      proposal: record.proposal
        ? {
            id: record.proposal.id,
            approvedAmountCents:
              record.proposal.approvedAmountCents !== null
                ? Number(record.proposal.approvedAmountCents)
                : null,
            monthlyInterestRate: record.proposal.monthlyInterestRate,
            installments: record.proposal.installments,
            installmentAmountCents:
              record.proposal.installmentAmountCents !== null
                ? Number(record.proposal.installmentAmountCents)
                : null,
            totalCostCents:
              record.proposal.totalCostCents !== null
                ? Number(record.proposal.totalCostCents)
                : null,
            rejectionReason: record.proposal.rejectionReason,
            decidedById: record.proposal.decidedById,
            createdAt: record.proposal.createdAt.toISOString(),
          }
        : null,
      attachments: record.attachments.map((att) => ({
        id: att.id,
        docType: att.docType,
        originalName: att.originalName,
        mimeType: att.mimeType,
        sizeBytes: att.sizeBytes,
        createdAt: att.createdAt.toISOString(),
      })),
      comments: record.comments.map((c) => ({
        id: c.id,
        authorId: c.authorId,
        authorName: c.authorName,
        authorRole: c.authorRole,
        content: c.content,
        createdAt: c.createdAt.toISOString(),
      })),
      statusHistory: record.statusHistory.map((h) => ({
        id: h.id,
        previousStatus: h.previousStatus,
        newStatus: h.newStatus,
        changedById: h.changedById,
        changedByLabel: h.changedByLabel,
        observation: h.observation,
        changedAt: h.changedAt.toISOString(),
      })),
    };
  }
}
