import argon2 from 'argon2';
import type { IPasswordHasher } from '../../application/interfaces/IPasswordHasher.js';

export class Argon2PasswordHasher implements IPasswordHasher {
  public async hash(plain: string): Promise<string> {
    return argon2.hash(plain, {
      type: argon2.argon2id,
    });
  }

  public async verify(hash: string, plain: string): Promise<boolean> {
    return argon2.verify(hash, plain);
  }
}
