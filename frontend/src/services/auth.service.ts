import type { PublicUser } from '@/types/credit';
import { api } from './api';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  name: string;
  cpf: string;
  email: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  tokenType: 'Bearer';
  user: PublicUser;
}

export const authService = {
  async login(payload: LoginPayload): Promise<LoginResponse> {
    const { data } = await api.post<LoginResponse>('/api/auth/login', payload);
    return data;
  },

  async register(payload: RegisterPayload): Promise<{ user: PublicUser }> {
    const { data } = await api.post<{ user: PublicUser }>('/api/auth/register', payload);
    return data;
  },

  async me(): Promise<{ user: PublicUser }> {
    const { data } = await api.get<{ user: PublicUser }>('/api/auth/me');
    return data;
  },
};
