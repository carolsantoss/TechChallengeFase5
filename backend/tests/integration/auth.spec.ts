import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type {
  CreateUserInput,
  IUserRepository,
  UserRecord,
} from '../../src/application/interfaces/IUserRepository.js';
import { Argon2PasswordHasher } from '../../src/infrastructure/security/Argon2PasswordHasher.js';
import { buildApp } from '../../src/presentation/app.js';
import { authenticate, requireRole } from '../../src/presentation/http/middlewares/auth.js';

class InMemoryUserRepository implements IUserRepository {
  private readonly users: UserRecord[] = [];

  public clear(): void {
    this.users.length = 0;
  }

  public async create(data: CreateUserInput): Promise<UserRecord> {
    const record: UserRecord = {
      id: randomUUID(),
      name: data.name,
      cpf: data.cpf,
      email: data.email,
      passwordHash: data.passwordHash,
      role: data.role,
      createdAt: new Date(),
    };
    this.users.push(record);
    return record;
  }

  public async findByEmail(email: string): Promise<UserRecord | null> {
    return this.users.find((u) => u.email === email) ?? null;
  }

  public async findByCpf(cpf: string): Promise<UserRecord | null> {
    return this.users.find((u) => u.cpf === cpf) ?? null;
  }

  public async findById(id: string): Promise<UserRecord | null> {
    return this.users.find((u) => u.id === id) ?? null;
  }
}

describe('Auth & Security Integration (/api/auth)', () => {
  let app: FastifyInstance;
  const userRepository = new InMemoryUserRepository();
  const passwordHasher = new Argon2PasswordHasher();

  beforeAll(async () => {
    app = await buildApp({ userRepository, passwordHasher });

    // Rota protegida para validar middleware RBAC real
    app.get(
      '/api/test-analyst-only',
      { preHandler: [authenticate, requireRole('ANALISTA')] },
      async () => ({ ok: true }),
    );

    await app.ready();
  });

  beforeEach(() => {
    userRepository.clear();
  });

  afterAll(async () => {
    await app.close();
  });

  it('responds 200 on GET /health and serves OpenAPI spec at /docs/json', async () => {
    const healthRes = await app.inject({ method: 'GET', url: '/health' });
    expect(healthRes.statusCode).toBe(200);
    expect(healthRes.json().status).toBe('ok');

    const docsRes = await app.inject({ method: 'GET', url: '/docs/json' });
    expect(docsRes.statusCode).toBe(200);
    expect(docsRes.json().openapi).toBeDefined();
  });

  it('registers a CLIENTE with masked CPF (LGPD) and validates duplicates/invalid CPF', async () => {
    const validRes = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: {
        name: 'Maria Silva',
        cpf: '529.982.247-25',
        email: 'Maria@Example.com',
        password: 'Password123',
      },
    });

    expect(validRes.statusCode).toBe(201);
    const body = validRes.json();
    expect(body.user.role).toBe('CLIENTE');
    expect(body.user.email).toBe('maria@example.com');
    expect(body.user.cpf).toBe('***.982.247-**');

    // CPF inválido -> 422
    const invalidCpfRes = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: {
        name: 'João Teste',
        cpf: '111.111.111-11',
        email: 'joao@example.com',
        password: 'Password123',
      },
    });
    expect(invalidCpfRes.statusCode).toBe(422);
    expect(invalidCpfRes.json().code).toBe('INVALID_CPF');

    // Senha menor que 8 caracteres -> 400
    const shortPasswordRes = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: {
        name: 'João Teste',
        cpf: '11144477735',
        email: 'joao.senha@example.com',
        password: '1234567',
      },
    });
    expect(shortPasswordRes.statusCode).toBe(400);

    // CPF duplicado -> 409
    const dupCpfRes = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: {
        name: 'Outro Nome',
        cpf: '52998224725',
        email: 'outro@example.com',
        password: 'Password123',
      },
    });
    expect(dupCpfRes.statusCode).toBe(409);

    // E-mail duplicado -> 409
    const dupEmailRes = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: {
        name: 'Outro Nome',
        cpf: '11144477735',
        email: 'maria@example.com',
        password: 'Password123',
      },
    });
    expect(dupEmailRes.statusCode).toBe(409);
  });

  it('authenticates with JWT, protects /me against 401, and enforces RBAC (403)', async () => {
    await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: {
        name: 'Cliente Um',
        cpf: '52998224725',
        email: 'cliente1@liberaai.com',
        password: 'Password123',
      },
    });

    // Senha errada -> 401
    const wrongPassRes = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: {
        email: 'cliente1@liberaai.com',
        password: 'WrongPassword',
      },
    });
    expect(wrongPassRes.statusCode).toBe(401);

    // Login válido -> 200
    const loginRes = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: {
        email: 'cliente1@liberaai.com',
        password: 'Password123',
      },
    });
    expect(loginRes.statusCode).toBe(200);
    const { accessToken, user } = loginRes.json();
    expect(accessToken).toBeTypeOf('string');
    expect(user.cpf).toBe('***.982.247-**');

    // Acesso sem token -> 401
    const noTokenRes = await app.inject({
      method: 'GET',
      url: '/api/auth/me',
    });
    expect(noTokenRes.statusCode).toBe(401);

    // Acesso com token -> 200
    const meRes = await app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: {
        authorization: `Bearer ${accessToken}`,
      },
    });
    expect(meRes.statusCode).toBe(200);
    expect(meRes.json().user.cpf).toBe('***.982.247-**');

    // Cliente tentando acessar rota de ANALISTA -> 403
    const forbiddenRes = await app.inject({
      method: 'GET',
      url: '/api/test-analyst-only',
      headers: {
        authorization: `Bearer ${accessToken}`,
      },
    });
    expect(forbiddenRes.statusCode).toBe(403);
    expect(forbiddenRes.json().code).toBe('FORBIDDEN');

    // Analista acessando rota de ANALISTA -> 200
    const analystHash = await passwordHasher.hash('Analyst123');
    await userRepository.create({
      name: 'Analista Banco',
      cpf: '11144477735',
      email: 'analista@liberaai.com',
      passwordHash: analystHash,
      role: 'ANALISTA',
    });

    const analystLogin = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: {
        email: 'analista@liberaai.com',
        password: 'Analyst123',
      },
    });
    const analystToken = analystLogin.json().accessToken;

    const analystAllowedRes = await app.inject({
      method: 'GET',
      url: '/api/test-analyst-only',
      headers: {
        authorization: `Bearer ${analystToken}`,
      },
    });
    expect(analystAllowedRes.statusCode).toBe(200);
    expect(analystAllowedRes.json().ok).toBe(true);
  });
});
