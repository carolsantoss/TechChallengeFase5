export type UserRole = 'CLIENTE' | 'ANALISTA';

export type CreditModality =
  | 'EMPRESTIMO_PESSOAL'
  | 'CREDITO_CONSIGNADO'
  | 'FINANCIAMENTO_VEICULO'
  | 'AUMENTO_LIMITE_CARTAO'
  | 'CAPITAL_GIRO_MEI'
  | 'CREDITO_GARANTIA_IMOVEL'
  | 'ANTECIPACAO_FGTS';

export type RiskLevel = 'BAIXO' | 'MEDIO' | 'ALTO';

export type CreditStatus =
  | 'SOLICITADA'
  | 'EM_ANALISE'
  | 'PENDENTE_DOCUMENTACAO'
  | 'APROVADA'
  | 'REPROVADA'
  | 'CONTRATADA'
  | 'CANCELADA';

export type DocumentType = 'IDENTIDADE' | 'RENDA' | 'COMPLEMENTAR';

export interface PublicUser {
  id: string;
  name: string;
  cpf: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface StatusHistoryItem {
  id: string;
  previousStatus: CreditStatus | null;
  newStatus: CreditStatus;
  changedById: string | null;
  changedByLabel: string;
  observation: string | null;
  changedAt: string;
}

export interface AttachmentItem {
  id: string;
  docType: DocumentType;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}

export interface CommentItem {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  content: string;
  createdAt: string;
}

export interface ProposalItem {
  id: string;
  approvedAmountCents: number | null;
  monthlyInterestRate: number | null;
  installments: number | null;
  installmentAmountCents: number | null;
  totalCostCents: number | null;
  rejectionReason: string | null;
  decidedById: string;
  createdAt: string;
}

export interface CreditRequestSummary {
  id: string;
  modality: CreditModality;
  purpose: string;
  requestedAmountCents: number;
  installments: number;
  monthlyIncomeMasked: string;
  estimatedInterestRate: number;
  estimatedInstallmentCents: number;
  totalCostCents: number;
  incomeCommitmentRatio: number;
  incomeCommitmentAlert: boolean;
  riskLevel: RiskLevel | null;
  status: CreditStatus;
  approvedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
  client: {
    id: string;
    name: string;
    cpf: string;
  };
  analyst: {
    id: string;
    name: string;
  } | null;
}

export interface CreditRequestDetail extends CreditRequestSummary {
  monthlyIncomeCents: number;
  proposal: ProposalItem | null;
  attachments: AttachmentItem[];
  comments: CommentItem[];
  statusHistory: StatusHistoryItem[];
}

export const MODALITY_LABELS: Record<CreditModality, string> = {
  EMPRESTIMO_PESSOAL: 'Empréstimo Pessoal',
  CREDITO_CONSIGNADO: 'Crédito Consignado',
  FINANCIAMENTO_VEICULO: 'Financiamento de Veículo',
  AUMENTO_LIMITE_CARTAO: 'Aumento de Limite do Cartão',
  CAPITAL_GIRO_MEI: 'Capital de Giro MEI',
  CREDITO_GARANTIA_IMOVEL: 'Crédito com Garantia de Imóvel',
  ANTECIPACAO_FGTS: 'Antecipação Saque-Aniversário FGTS',
};

export const STATUS_LABELS: Record<CreditStatus, string> = {
  SOLICITADA: 'Solicitada',
  EM_ANALISE: 'Em análise',
  PENDENTE_DOCUMENTACAO: 'Pendente de doc.',
  APROVADA: 'Aprovada',
  REPROVADA: 'Reprovada',
  CONTRATADA: 'Contratada',
  CANCELADA: 'Cancelada',
};

export const RISK_LABELS: Record<RiskLevel, string> = {
  BAIXO: 'Baixo',
  MEDIO: 'Médio',
  ALTO: 'Alto',
};
