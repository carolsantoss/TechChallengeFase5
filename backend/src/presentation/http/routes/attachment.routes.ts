import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { IAttachmentRepository } from '../../../application/interfaces/IAttachmentRepository.js';
import type { ICreditRequestRepository } from '../../../application/interfaces/ICreditRequestRepository.js';
import type { IStorageService } from '../../../application/interfaces/IStorageService.js';
import {
  DownloadAttachmentUseCase,
  UploadAttachmentUseCase,
} from '../../../application/use-cases/credit/AttachmentUseCases.js';
import { ValidationError } from '../../../domain/errors/DomainError.js';
import { authenticate } from '../middlewares/auth.js';
import { idParamSchema } from '../schemas/credit.schemas.js';

const docTypeSchema = z.enum(['IDENTIDADE', 'RENDA', 'COMPLEMENTAR']);

const attachmentParamsSchema = z.object({
  id: z.string().uuid(),
  attachmentId: z.string().uuid(),
});

const uploadQuerySchema = z.object({
  docType: docTypeSchema.optional(),
});

export interface AttachmentRoutesDeps {
  creditRequestRepository: ICreditRequestRepository;
  attachmentRepository: IAttachmentRepository;
  storageService: IStorageService;
}

export function buildAttachmentRoutes(deps: AttachmentRoutesDeps) {
  const uploadUseCase = new UploadAttachmentUseCase(
    deps.creditRequestRepository,
    deps.attachmentRepository,
    deps.storageService,
  );
  const downloadUseCase = new DownloadAttachmentUseCase(
    deps.creditRequestRepository,
    deps.attachmentRepository,
    deps.storageService,
  );

  return async function attachmentRoutes(app: FastifyInstance): Promise<void> {
    const typedApp = app.withTypeProvider<ZodTypeProvider>();

    typedApp.post('/:id/attachments', {
      preHandler: [authenticate],
      schema: {
        tags: ['Anexos'],
        summary: 'Enviar documento comprobatório (PDF, JPG ou PNG, máx 5MB)',
        security: [{ bearerAuth: [] }],
        params: idParamSchema,
        querystring: uploadQuerySchema,
      },
      handler: async (request, reply) => {
        const file = await request.file();
        if (!file) {
          throw new ValidationError('Arquivo multipart é obrigatório');
        }

        const rawDocType =
          request.query.docType ??
          (file.fields.docType && 'value' in file.fields.docType
            ? String(file.fields.docType.value)
            : undefined);

        const parsedDocType = docTypeSchema.safeParse(rawDocType);
        if (!parsedDocType.success) {
          throw new ValidationError(
            'docType inválido ou ausente. Valores permitidos: IDENTIDADE, RENDA, COMPLEMENTAR',
          );
        }

        const buffer = await file.toBuffer();

        const attachment = await uploadUseCase.execute({
          creditRequestId: request.params.id,
          actorId: request.user.sub,
          actorRole: request.user.role,
          docType: parsedDocType.data,
          originalName: file.filename,
          mimeType: file.mimetype,
          buffer,
        });

        return reply.status(201).send({ attachment });
      },
    });

    typedApp.get('/:id/attachments/:attachmentId/download', {
      preHandler: [authenticate],
      schema: {
        tags: ['Anexos'],
        summary: 'Download autenticado de anexo (dono da solicitação ou analista)',
        security: [{ bearerAuth: [] }],
        params: attachmentParamsSchema,
      },
      handler: async (request, reply) => {
        const result = await downloadUseCase.execute({
          creditRequestId: request.params.id,
          attachmentId: request.params.attachmentId,
          actorId: request.user.sub,
          actorRole: request.user.role,
        });

        const safeDownloadName = result.attachment.originalName.replace(/[\x00-\x1f\x7f";\\\/]/g, '_');
        reply.header('Content-Type', result.contentType);
        reply.header('X-Content-Type-Options', 'nosniff');
        reply.header(
          'Content-Disposition',
          `attachment; filename="${safeDownloadName}"`,
        );
        return reply.send(result.stream);
      },
    });
  };
}
