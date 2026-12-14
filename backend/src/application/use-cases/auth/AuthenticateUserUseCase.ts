import type { UserRole } from '../../../domain/enums.js';
import { UnauthorizedError } from '../../../domain/errors/DomainError.js';
import { UserPresenter, type PublicUserDto } from '../../dtos/UserPresenter.js';
import type { IPasswordHasher } from '../../interfaces/IPasswordHasher.js';
import type { IUserRepository } from '../../interfaces/IUserRepository.js';

export interface AuthenticateUserInput {
  email: string;
  password: string;
}

export interface AuthenticateUserOutput {
  user: PublicUserDto;
  tokenSubject: {
    sub: string;
    role: UserRole;
  };
}

export class AuthenticateUserUseCase {
  constructor(
    private readonly userRepository: IUserRepository,
    private readonly passwordHasher: IPasswordHasher,
  ) {}

  public async execute(input: AuthenticateUserInput): Promise<AuthenticateUserOutput> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const user = await this.userRepository.findByEmail(normalizedEmail);

    if (!user) {
      throw new UnauthorizedError('E-mail ou senha inválidos');
    }

    const validPassword = await this.passwordHasher.verify(user.passwordHash, input.password);
    if (!validPassword) {
      throw new UnauthorizedError('E-mail ou senha inválidos');
    }

    return {
      user: UserPresenter.toPublicProfile(user),
      tokenSubject: {
        sub: user.id,
        role: user.role,
      },
    };
  }
}
