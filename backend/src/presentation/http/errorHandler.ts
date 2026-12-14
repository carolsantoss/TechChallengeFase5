import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { hasZodFastifySchemaValidationErrors } from 'fastify-type-provider-zod';
import { DomainError } from '../../domain/errors/DomainError.js';
import { env } from '../../infrastructure/config/env.js';

export function globalErrorHandler(
  error: FastifyError | Error,
  request: FastifyRequest,
  reply: FastifyReply,
): void {
  if (error instanceof DomainError) {
    void reply.status(error.httpStatus).send({
      statusCode: error.httpStatus,
      code: error.code,
      message: error.message,
    });
    return;
  }

  if (hasZodFastifySchemaValidationErrors(error)) {
    void reply.status(400).send({
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: 'Dados de entrada inválidos',
      details: error.validation.map((issue) => ({
        path: issue.instancePath || issue.params?.issue?.path?.join('.') || '',
        message: issue.message,
      })),
    });
    return;
  }

  const fastifyErr = error as FastifyError;
  if (fastifyErr.code?.startsWith('FST_JWT_') || fastifyErr.statusCode === 401) {
    void reply.status(401).send({
      statusCode: 401,
      code: 'UNAUTHORIZED',
      message: 'Token inválido ou ausente',
    });
    return;
  }

  if (fastifyErr.code === 'FST_REQ_FILE_TOO_LARGE') {
    void reply.status(413).send({
      statusCode: 413,
      code: 'FILE_TOO_LARGE',
      message: 'Arquivo excede o tamanho máximo permitido (5MB)',
    });
    return;
  }

  if (fastifyErr.statusCode && fastifyErr.statusCode >= 400 && fastifyErr.statusCode < 500) {
    void reply.status(fastifyErr.statusCode).send({
      statusCode: fastifyErr.statusCode,
      code: fastifyErr.code ?? 'BAD_REQUEST',
      message: fastifyErr.message,
    });
    return;
  }

  request.log.error(error, 'Unhandled error');

  void reply.status(500).send({
    statusCode: 500,
    code: 'INTERNAL_SERVER_ERROR',
    message: env.NODE_ENV === 'production' ? 'Erro interno do servidor' : error.message,
  });
}
