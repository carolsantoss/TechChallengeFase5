import { NotFoundError } from '../../../domain/errors/DomainError.js';
import { UserPresenter, type PublicUserDto } from '../../dtos/UserPresenter.js';
import type { IUserRepository } from '../../interfaces/IUserRepository.js';

export class GetAuthenticatedUserUseCase {
  constructor(private readonly userRepository: IUserRepository) {}

  public async execute(userId: string): Promise<PublicUserDto> {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new NotFoundError('Usuário não encontrado');
    }
    return UserPresenter.toPublicProfile(user);
  }
}
