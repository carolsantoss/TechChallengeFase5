import type {
  CreditModality,
  CreditStatus,
  DocumentType,
  RiskLevel,
  UserRole,
} from '../../domain/enums.js';

export interface CreditUserSummary {
  id: string;
  name: string;
  cpf: string;
  email: string;
  role: UserRole;
}

export interface ProposalRecord {
  id: string;
  creditRequestId: string;
  approvedAmountCents: bigint | null;
  monthlyInterestRate: number | null;
  installments: number | null;
  installmentAmountCents: bigint | null;
  totalCostCents: bigint | null;
  rejectionReason: string | null;
  decidedById: string;
  createdAt: Date;
}

export interface AttachmentRecord {
  id: string;
  creditRequestId: string;
  uploadedById: string;
  docType: DocumentType;
  storageKey: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: Date;
}

export interface CommentRecord {
  id: string;
  creditRequestId: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  content: string;
  createdAt: Date;
}

export interface StatusHistoryRecord {
  id: string;
  creditRequestId: string;
  previousStatus: CreditStatus | null;
  newStatus: CreditStatus;
  changedById: string | null;
  changedByLabel: string;
  observation: string | null;
  changedAt: Date;
}

export interface CreditRequestRecord {
  id: string;
  clientId: string;
  analystId: string | null;
  modality: CreditModality;
  purpose: string;
  requestedAmountCents: bigint;
  installments: number;
  monthlyIncomeCents: bigint;
  estimatedInterestRate: number;
  estimatedInstallmentCents: bigint;
  totalCostCents: bigint;
  incomeCommitmentRatio: number;
  incomeCommitmentAlert: boolean;
  riskLevel: RiskLevel | null;
  status: CreditStatus;
  approvedAt: Date | null;
  expiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  client: CreditUserSummary;
  analyst: CreditUserSummary | null;
}

export interface CreditRequestDetailRecord extends CreditRequestRecord {
  proposal: ProposalRecord | null;
  attachments: AttachmentRecord[];
  comments: CommentRecord[];
  statusHistory: StatusHistoryRecord[];
}

export interface CreateCreditRequestData {
  clientId: string;
  modality: CreditModality;
  purpose: string;
  requestedAmountCents: bigint;
  installments: number;
  monthlyIncomeCents: bigint;
  estimatedInterestRate: number;
  estimatedInstallmentCents: bigint;
  totalCostCents: bigint;
  incomeCommitmentRatio: number;
  incomeCommitmentAlert: boolean;
  changedByLabel: string;
  initialObservation: string;
}

export interface ListCreditRequestsFilters {
  clientId?: string;
  modality?: CreditModality;
  status?: CreditStatus;
  riskLevel?: RiskLevel;
  minAmountCents?: bigint;
  maxAmountCents?: bigint;
  incomeAlert?: boolean;
  page: number;
  limit: number;
}

export interface PaginatedCreditRequests {
  items: CreditRequestRecord[];
  total: number;
  page: number;
  limit: number;
}

export interface TransitionStatusParams {
  creditRequestId: string;
  previousStatus: CreditStatus;
  newStatus: CreditStatus;
  changedById: string | null;
  changedByLabel: string;
  observation: string | null;
  analystId?: string | null;
  comment?: {
    authorId: string;
    content: string;
  };
}

export interface ApproveCreditRequestParams {
  creditRequestId: string;
  previousStatus: CreditStatus;
  analystId: string;
  analystName: string;
  approvedAmountCents: bigint;
  monthlyInterestRate: number;
  installments: number;
  installmentAmountCents: bigint;
  totalCostCents: bigint;
  approvedAt: Date;
  expiresAt: Date;
  observation: string | null;
}

export interface RejectCreditRequestParams {
  creditRequestId: string;
  previousStatus: CreditStatus;
  analystId: string;
  analystName: string;
  rejectionReason: string;
}

export interface DashboardMetrics {
  totalRequestedCents: number;
  totalApprovedCents: number;
  approvalRatePercent: number;
  avgAnalysisTimeHours: number;
  countByStatus: Record<CreditStatus, number>;
  byModality: Array<{
    modality: CreditModality;
    count: number;
    totalRequestedCents: number;
    totalApprovedCents: number;
  }>;
}

export interface ICreditRequestRepository {
  createWithInitialHistory(data: CreateCreditRequestData): Promise<CreditRequestDetailRecord>;
  findById(id: string): Promise<CreditRequestDetailRecord | null>;
  list(filters: ListCreditRequestsFilters): Promise<PaginatedCreditRequests>;
  transitionStatus(params: TransitionStatusParams): Promise<CreditRequestDetailRecord>;
  updateRiskLevel(id: string, riskLevel: RiskLevel): Promise<CreditRequestDetailRecord>;
  approveWithProposal(params: ApproveCreditRequestParams): Promise<CreditRequestDetailRecord>;
  rejectWithProposal(params: RejectCreditRequestParams): Promise<CreditRequestDetailRecord>;
  addComment(params: {
    creditRequestId: string;
    authorId: string;
    content: string;
  }): Promise<CreditRequestDetailRecord>;
  getDashboardMetrics(): Promise<DashboardMetrics>;
  findExpiredApproved(now: Date): Promise<CreditRequestRecord[]>;
}
