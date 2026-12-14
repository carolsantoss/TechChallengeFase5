import type {
  AttachmentItem,
  CreditModality,
  CreditRequestDetail,
  CreditRequestSummary,
  DocumentType,
} from '@/types/credit';
import { api } from './api';

export interface SimulatePayload {
  modality: CreditModality;
  requestedAmountCents: number;
  installments: number;
  monthlyIncomeCents: number;
}

export interface SimulationResult {
  modality: CreditModality;
  requestedAmountCents: number;
  installments: number;
  monthlyIncomeCents: number;
  monthlyInterestRate: number;
  installmentCents: number;
  totalCostCents: number;
  totalInterestCents: number;
  incomeCommitmentRatio: number;
  incomeCommitmentAlert: boolean;
}

export interface CreateCreditRequestPayload {
  modality: CreditModality;
  purpose: string;
  requestedAmountCents: number;
  installments: number;
  monthlyIncomeCents: number;
}

export interface PaginatedCreditRequestsResponse {
  items: CreditRequestSummary[];
  total: number;
  page: number;
  limit: number;
}

export const creditService = {
  async simulate(payload: SimulatePayload): Promise<SimulationResult> {
    const { data } = await api.post<SimulationResult>('/api/simulations', payload);
    return data;
  },

  async createRequest(payload: CreateCreditRequestPayload): Promise<CreditRequestDetail> {
    const { data } = await api.post<{ creditRequest: CreditRequestDetail }>(
      '/api/credit-requests',
      payload,
    );
    return data.creditRequest;
  },

  async listMyRequests(page = 1, limit = 20): Promise<PaginatedCreditRequestsResponse> {
    const { data } = await api.get<PaginatedCreditRequestsResponse>('/api/credit-requests/my', {
      params: { page, limit },
    });
    return data;
  },

  async getRequestDetail(id: string): Promise<CreditRequestDetail> {
    const { data } = await api.get<{ creditRequest: CreditRequestDetail }>(
      `/api/credit-requests/${id}`,
    );
    return data.creditRequest;
  },

  async addComment(id: string, content: string): Promise<CreditRequestDetail> {
    const { data } = await api.post<{ creditRequest: CreditRequestDetail }>(
      `/api/credit-requests/${id}/comments`,
      { content },
    );
    return data.creditRequest;
  },

  async cancelRequest(id: string, observation: string): Promise<CreditRequestDetail> {
    const { data } = await api.patch<{ creditRequest: CreditRequestDetail }>(
      `/api/credit-requests/${id}/cancel`,
      { observation },
    );
    return data.creditRequest;
  },

  async acceptProposal(id: string): Promise<CreditRequestDetail> {
    const { data } = await api.patch<{ creditRequest: CreditRequestDetail }>(
      `/api/credit-requests/${id}/proposal/accept`,
    );
    return data.creditRequest;
  },

  async rejectProposal(id: string, observation: string): Promise<CreditRequestDetail> {
    const { data } = await api.patch<{ creditRequest: CreditRequestDetail }>(
      `/api/credit-requests/${id}/proposal/reject`,
      { observation },
    );
    return data.creditRequest;
  },

  async uploadAttachment(
    id: string,
    docType: DocumentType,
    file: File,
  ): Promise<AttachmentItem> {
    const formData = new FormData();
    formData.append('docType', docType);
    formData.append('file', file);

    const { data } = await api.post<{ attachment: AttachmentItem }>(
      `/api/credit-requests/${id}/attachments`,
      formData,
      { params: { docType } },
    );
    return data.attachment;
  },

  async downloadAttachment(
    creditRequestId: string,
    attachmentId: string,
    originalName: string,
  ): Promise<void> {
    const response = await api.get<Blob>(
      `/api/credit-requests/${creditRequestId}/attachments/${attachmentId}/download`,
      { responseType: 'blob' },
    );
    const url = URL.createObjectURL(response.data);
    const link = document.createElement('a');
    link.href = url;
    link.download = originalName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },
};
