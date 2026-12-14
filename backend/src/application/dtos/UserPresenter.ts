import type { UserRole } from '../../domain/enums.js';
import { LgpdMasker } from '../../domain/services/LgpdMasker.js';
import type { UserRecord } from '../interfaces/IUserRepository.js';

export interface PublicUserDto {
  id: string;
  name: string;
  cpf: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface MaskedUserSummaryDto {
  id: string;
  name: string;
  cpf: string;
}

export class UserPresenter {
  public static toPublicProfile(user: UserRecord): PublicUserDto {
    return {
      id: user.id,
      name: user.name,
      cpf: LgpdMasker.maskCpf(user.cpf),
      email: user.email,
      role: user.role,
      createdAt: user.createdAt.toISOString(),
    };
  }

  public static toMaskedSummary(user: Pick<UserRecord, 'id' | 'name' | 'cpf'>): MaskedUserSummaryDto {
    return {
      id: user.id,
      name: user.name,
      cpf: LgpdMasker.maskCpf(user.cpf),
    };
  }
}
