import type { FastifyReply, FastifyRequest } from 'fastify';
import type { UserRole } from '../../../domain/enums.js';
import { ForbiddenError, UnauthorizedError } from '../../../domain/errors/DomainError.js';

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: {
      sub: string;
      role: UserRole;
    };
    user: {
      sub: string;
      role: UserRole;
    };
  }
}

export async function authenticate(
  request: FastifyRequest,
  _reply: FastifyReply,
): Promise<void> {
  try {
    await request.jwtVerify();
  } catch {
    throw new UnauthorizedError('Token inválido ou ausente');
  }
}

export function requireRole(...allowedRoles: UserRole[]) {
  return async function checkRole(
    request: FastifyRequest,
    _reply: FastifyReply,
  ): Promise<void> {
    if (!request.user) {
      throw new UnauthorizedError('Não autenticado');
    }
    if (!allowedRoles.includes(request.user.role)) {
      throw new ForbiddenError('Você não tem permissão para acessar este recurso');
    }
  };
}
