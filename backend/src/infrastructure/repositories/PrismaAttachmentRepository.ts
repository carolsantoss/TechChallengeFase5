import type { PrismaClient } from '@prisma/client';
import type {
  CreateAttachmentInput,
  IAttachmentRepository,
} from '../../application/interfaces/IAttachmentRepository.js';
import type { AttachmentRecord } from '../../application/interfaces/ICreditRequestRepository.js';

export class PrismaAttachmentRepository implements IAttachmentRepository {
  constructor(private readonly prisma: PrismaClient) {}

  public async create(data: CreateAttachmentInput): Promise<AttachmentRecord> {
    return this.prisma.attachment.create({
      data: {
        creditRequestId: data.creditRequestId,
        uploadedById: data.uploadedById,
        docType: data.docType,
        storageKey: data.storageKey,
        originalName: data.originalName,
        mimeType: data.mimeType,
        sizeBytes: data.sizeBytes,
      },
    });
  }

  public async findByIdAndCreditRequest(
    attachmentId: string,
    creditRequestId: string,
  ): Promise<AttachmentRecord | null> {
    return this.prisma.attachment.findFirst({
      where: {
        id: attachmentId,
        creditRequestId,
      },
    });
  }
}
