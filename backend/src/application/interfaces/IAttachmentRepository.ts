import type { DocumentType } from '../../domain/enums.js';
import type { AttachmentRecord } from './ICreditRequestRepository.js';

export interface CreateAttachmentInput {
  creditRequestId: string;
  uploadedById: string;
  docType: DocumentType;
  storageKey: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
}

export interface IAttachmentRepository {
  create(data: CreateAttachmentInput): Promise<AttachmentRecord>;
  findByIdAndCreditRequest(
    attachmentId: string,
    creditRequestId: string,
  ): Promise<AttachmentRecord | null>;
}
