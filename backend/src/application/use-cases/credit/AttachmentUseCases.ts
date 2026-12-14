import { randomUUID } from 'node:crypto';
import path from 'node:path';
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

function hasValidMagicBytes(mimeType: string, buffer: Buffer): boolean {
  if (mimeType === 'application/pdf') {
    // %PDF-
    return (
      buffer.byteLength >= 5 &&
      buffer[0] === 0x25 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x44 &&
      buffer[3] === 0x46 &&
      buffer[4] === 0x2d
    );
  }
  if (mimeType === 'image/jpeg') {
    // FF D8 FF
    return (
      buffer.byteLength >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    );
  }
  if (mimeType === 'image/png') {
    // 89 50 4E 47 0D 0A 1A 0A
    return (
      buffer.byteLength >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }
  return false;
}

function sanitizeOriginalFilename(rawName: string): string {
  const base = path.posix.basename(rawName.replace(/\\/g, '/'));
  const cleaned = base.replace(/[\x00-\x1f\x7f";]/g, '').trim();
  return cleaned.length > 0 ? cleaned.slice(0, 180) : 'documento';
}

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

    if (!hasValidMagicBytes(params.mimeType, params.buffer)) {
      throw new ValidationError(
        'Conteúdo do arquivo não corresponde ao tipo MIME declarado',
        'INVALID_FILE_SIGNATURE',
      );
    }

    const sanitizedOriginalName = sanitizeOriginalFilename(params.originalName);
    const safeName = sanitizedOriginalName.replace(/[^a-zA-Z0-9._-]/g, '_');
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
      originalName: sanitizedOriginalName,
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
