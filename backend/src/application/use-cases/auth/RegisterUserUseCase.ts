import { ConflictError } from '../../../domain/errors/DomainError.js';
import { CpfValidator } from '../../../domain/services/CpfValidator.js';
import { UserPresenter, type PublicUserDto } from '../../dtos/UserPresenter.js';
import type { IPasswordHasher } from '../../interfaces/IPasswordHasher.js';
import type { IUserRepository } from '../../interfaces/IUserRepository.js';

export interface RegisterUserInput {
  name: string;
  cpf: string;
  email: string;
  password: string;
}

export class RegisterUserUseCase {
  constructor(
    private readonly userRepository: IUserRepository,
    private readonly passwordHasher: IPasswordHasher,
  ) {}

  public async execute(input: RegisterUserInput): Promise<PublicUserDto> {
    const cleanCpf = CpfValidator.validateOrThrow(input.cpf);
    const normalizedEmail = input.email.trim().toLowerCase();

    const existingByCpf = await this.userRepository.findByCpf(cleanCpf);
    if (existingByCpf) {
      throw new ConflictError('CPF já cadastrado');
    }

    const existingByEmail = await this.userRepository.findByEmail(normalizedEmail);
    if (existingByEmail) {
      throw new ConflictError('E-mail já cadastrado');
    }

    const passwordHash = await this.passwordHasher.hash(input.password);

    const created = await this.userRepository.create({
      name: input.name.trim(),
      cpf: cleanCpf,
      email: normalizedEmail,
      passwordHash,
      role: 'CLIENTE',
    });

    return UserPresenter.toPublicProfile(created);
  }
}
