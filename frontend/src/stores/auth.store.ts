import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { TOKEN_STORAGE_KEY } from '@/services/api';
import {
  authService,
  type LoginPayload,
  type RegisterPayload,
} from '@/services/auth.service';
import type { PublicUser } from '@/types/credit';

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(localStorage.getItem(TOKEN_STORAGE_KEY));
  const user = ref<PublicUser | null>(null);
  const initialized = ref(false);

  const isAuthenticated = computed(() => Boolean(token.value && user.value));
  const isClient = computed(() => user.value?.role === 'CLIENTE');
  const isAnalyst = computed(() => user.value?.role === 'ANALISTA');

  function setToken(newToken: string | null) {
    token.value = newToken;
    if (newToken) {
      localStorage.setItem(TOKEN_STORAGE_KEY, newToken);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  }

  async function login(payload: LoginPayload): Promise<PublicUser> {
    const response = await authService.login(payload);
    setToken(response.accessToken);
    user.value = response.user;
    initialized.value = true;
    return response.user;
  }

  async function register(payload: RegisterPayload): Promise<PublicUser> {
    const response = await authService.register(payload);
    return response.user;
  }

  async function loadCurrentUser(): Promise<void> {
    if (!token.value) {
      user.value = null;
      initialized.value = true;
      return;
    }

    try {
      const response = await authService.me();
      user.value = response.user;
    } catch {
      setToken(null);
      user.value = null;
    } finally {
      initialized.value = true;
    }
  }

  function logout() {
    setToken(null);
    user.value = null;
    initialized.value = true;
  }

  return {
    token,
    user,
    initialized,
    isAuthenticated,
    isClient,
    isAnalyst,
    login,
    register,
    loadCurrentUser,
    logout,
  };
});
