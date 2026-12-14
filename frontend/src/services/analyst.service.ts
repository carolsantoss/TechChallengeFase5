import type {
  CreditModality,
  CreditRequestDetail,
  CreditRequestSummary,
  CreditStatus,
  RiskLevel,
} from '@/types/credit';
import { api } from './api';

export interface AnalystListFilters {
  modality?: CreditModality;
  status?: CreditStatus;
  riskLevel?: RiskLevel;
  minAmountCents?: number;
  maxAmountCents?: number;
  incomeAlert?: boolean;
  page?: number;
  limit?: number;
}

export interface AnalystListResponse {
  items: CreditRequestSummary[];
  total: number;
  page: number;
  limit: number;
}

export interface ApproveProposalPayload {
  approvedAmountCents: number;
  monthlyInterestRate: number;
  installments: number;
  observation?: string;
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

export const analystService = {
  async listRequests(filters: AnalystListFilters = {}): Promise<AnalystListResponse> {
    const params: Record<string, string | number | boolean> = {};
    if (filters.modality) params.modality = filters.modality;
    if (filters.status) params.status = filters.status;
    if (filters.riskLevel) params.riskLevel = filters.riskLevel;
    if (filters.minAmountCents !== undefined) params.minAmountCents = filters.minAmountCents;
    if (filters.maxAmountCents !== undefined) params.maxAmountCents = filters.maxAmountCents;
    if (filters.incomeAlert !== undefined) params.incomeAlert = String(filters.incomeAlert);
    params.page = filters.page ?? 1;
    params.limit = filters.limit ?? 20;

    const { data } = await api.get<AnalystListResponse>('/api/analyst/credit-requests', {
      params,
    });
    return data;
  },

  async assignToMe(id: string): Promise<CreditRequestDetail> {
    const { data } = await api.patch<{ creditRequest: CreditRequestDetail }>(
      `/api/analyst/credit-requests/${id}/assign`,
    );
    return data.creditRequest;
  },

  async classifyRisk(id: string, riskLevel: RiskLevel): Promise<CreditRequestDetail> {
    const { data } = await api.patch<{ creditRequest: CreditRequestDetail }>(
      `/api/analyst/credit-requests/${id}/risk`,
      { riskLevel },
    );
    return data.creditRequest;
  },

  async requestDocuments(id: string, observation: string): Promise<CreditRequestDetail> {
    const { data } = await api.patch<{ creditRequest: CreditRequestDetail }>(
      `/api/analyst/credit-requests/${id}/request-documents`,
      { observation },
    );
    return data.creditRequest;
  },

  async approve(id: string, payload: ApproveProposalPayload): Promise<CreditRequestDetail> {
    const { data } = await api.patch<{ creditRequest: CreditRequestDetail }>(
      `/api/analyst/credit-requests/${id}/approve`,
      payload,
    );
    return data.creditRequest;
  },

  async reject(id: string, rejectionReason: string): Promise<CreditRequestDetail> {
    const { data } = await api.patch<{ creditRequest: CreditRequestDetail }>(
      `/api/analyst/credit-requests/${id}/reject`,
      { rejectionReason },
    );
    return data.creditRequest;
  },

  async getDashboard(): Promise<DashboardMetrics> {
    const { data } = await api.get<DashboardMetrics>('/api/analyst/dashboard');
    return data;
  },
};
