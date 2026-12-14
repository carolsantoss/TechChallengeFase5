import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TOKEN_STORAGE_KEY } from '@/services/api';
import { authService } from '@/services/auth.service';
import { useAuthStore } from '@/stores/auth.store';

describe('auth.store', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('logs in, persists token, sets user and role flags, and logs out cleanly', async () => {
    vi.spyOn(authService, 'login').mockResolvedValue({
      accessToken: 'jwt-token-123',
      tokenType: 'Bearer',
      user: {
        id: 'user-1',
        name: 'Maria Cliente',
        cpf: '***.982.247-**',
        email: 'maria@liberaai.com',
        role: 'CLIENTE',
        createdAt: new Date().toISOString(),
      },
    });

    const store = useAuthStore();
    expect(store.isAuthenticated).toBe(false);

    await store.login({ email: 'maria@liberaai.com', password: 'Secret123' });

    expect(store.token).toBe('jwt-token-123');
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBe('jwt-token-123');
    expect(store.isAuthenticated).toBe(true);
    expect(store.isClient).toBe(true);
    expect(store.isAnalyst).toBe(false);

    store.logout();
    expect(store.token).toBeNull();
    expect(store.user).toBeNull();
    expect(store.isAuthenticated).toBe(false);
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
  });

  it('clears invalid token when loadCurrentUser fails', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'expired-token');
    vi.spyOn(authService, 'me').mockRejectedValue(new Error('401'));

    const store = useAuthStore();
    await store.loadCurrentUser();

    expect(store.initialized).toBe(true);
    expect(store.isAuthenticated).toBe(false);
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
  });
});
