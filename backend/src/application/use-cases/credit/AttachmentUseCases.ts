import { randomUUID } from 'node:crypto';
import type { DocumentType, UserRole } from '../../../domain/enums.js';
import {
  DomainError,
  NotFoundError,
  ValidationError,
} from '../../../domain/errors/DomainError.js';
import type { IAttachmentRepository } from '../../interfaces/IAttachmentRepository.js';
import type { ICreditRequestRepository } from '../../interfaces/ICreditRequestRepository.js';
import type { IStorageService } from '../../interfaces/IStorageService.js';
import { findAuthorizedCreditRequest } from './creditRequestAccess.js';

export const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
]);

export const MAX_ATTACHMENT_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

export class UploadAttachmentUseCase {
  constructor(
    private readonly creditRequestRepository: ICreditRequestRepository,
    private readonly attachmentRepository: IAttachmentRepository,
    private readonly storageService: IStorageService,
  ) {}

  public async execute(params: {
    creditRequestId: string;
    actorId: string;
    actorRole: UserRole;
    docType: DocumentType;
    originalName: string;
    mimeType: string;
    buffer: Buffer;
  }) {
    await findAuthorizedCreditRequest(
      this.creditRequestRepository,
      params.creditRequestId,
      { id: params.actorId, role: params.actorRole },
    );

    if (!ALLOWED_MIME_TYPES.has(params.mimeType)) {
      throw new ValidationError(
        'Tipo de arquivo inválido. Permitidos: application/pdf, image/jpeg, image/png',
        'INVALID_FILE_TYPE',
      );
    }

    if (params.buffer.byteLength === 0) {
      throw new ValidationError('Arquivo vazio não permitido', 'EMPTY_FILE');
    }

    if (params.buffer.byteLength > MAX_ATTACHMENT_SIZE_BYTES) {
      throw new DomainError(
        'Arquivo excede o tamanho máximo permitido (5MB)',
        'FILE_TOO_LARGE',
        413,
      );
    }

    const safeName = params.originalName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storageKey = `credit-requests/${params.creditRequestId}/${randomUUID()}-${safeName}`;

    await this.storageService.upload({
      key: storageKey,
      body: params.buffer,
      contentType: params.mimeType,
    });

    const attachment = await this.attachmentRepository.create({
      creditRequestId: params.creditRequestId,
      uploadedById: params.actorId,
      docType: params.docType,
      storageKey,
      originalName: params.originalName,
      mimeType: params.mimeType,
      sizeBytes: params.buffer.byteLength,
    });

    return {
      id: attachment.id,
      creditRequestId: attachment.creditRequestId,
      docType: attachment.docType,
      originalName: attachment.originalName,
      mimeType: attachment.mimeType,
      sizeBytes: attachment.sizeBytes,
      createdAt: attachment.createdAt.toISOString(),
    };
  }
}

export class DownloadAttachmentUseCase {
  constructor(
    private readonly creditRequestRepository: ICreditRequestRepository,
    private readonly attachmentRepository: IAttachmentRepository,
    private readonly storageService: IStorageService,
  ) {}

  public async execute(params: {
    creditRequestId: string;
    attachmentId: string;
    actorId: string;
    actorRole: UserRole;
  }) {
    await findAuthorizedCreditRequest(
      this.creditRequestRepository,
      params.creditRequestId,
      { id: params.actorId, role: params.actorRole },
    );

    const attachment = await this.attachmentRepository.findByIdAndCreditRequest(
      params.attachmentId,
      params.creditRequestId,
    );
    if (!attachment) {
      throw new NotFoundError('Anexo não encontrado');
    }

    const file = await this.storageService.getObjectStream(attachment.storageKey);

    return {
      attachment,
      stream: file.stream,
      contentType: file.contentType ?? attachment.mimeType,
    };
  }
}
