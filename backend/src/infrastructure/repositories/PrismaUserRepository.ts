import type { PrismaClient } from '@prisma/client';
import type {
  CreateUserInput,
  IUserRepository,
  UserRecord,
} from '../../application/interfaces/IUserRepository.js';

export class PrismaUserRepository implements IUserRepository {
  constructor(private readonly prisma: PrismaClient) {}

  public async create(data: CreateUserInput): Promise<UserRecord> {
    const user = await this.prisma.user.create({
      data: {
        name: data.name,
        cpf: data.cpf,
        email: data.email,
        passwordHash: data.passwordHash,
        role: data.role,
      },
    });
    return user;
  }

  public async findByEmail(email: string): Promise<UserRecord | null> {
    return this.prisma.user.findUnique({ where: { email } });
  }

  public async findByCpf(cpf: string): Promise<UserRecord | null> {
    return this.prisma.user.findUnique({ where: { cpf } });
  }

  public async findById(id: string): Promise<UserRecord | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }
}
