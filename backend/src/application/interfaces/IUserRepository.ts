import type { UserRole } from '../../domain/enums.js';

export interface UserRecord {
  id: string;
  name: string;
  cpf: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  createdAt: Date;
}

export interface CreateUserInput {
  name: string;
  cpf: string;
  email: string;
  passwordHash: string;
  role: UserRole;
}

export interface IUserRepository {
  create(data: CreateUserInput): Promise<UserRecord>;
  findByEmail(email: string): Promise<UserRecord | null>;
  findByCpf(cpf: string): Promise<UserRecord | null>;
  findById(id: string): Promise<UserRecord | null>;
}
