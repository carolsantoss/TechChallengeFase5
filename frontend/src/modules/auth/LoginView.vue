<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import AlertBanner from '@/components/AlertBanner.vue';
import AppLayout from '@/components/AppLayout.vue';
import { extractApiErrorMessage } from '@/services/api';
import { useAuthStore } from '@/stores/auth.store';

const authStore = useAuthStore();
const router = useRouter();

const email = ref('');
const password = ref('');
const loading = ref(false);
const errorMessage = ref('');

async function handleSubmit() {
  errorMessage.value = '';
  loading.value = true;
  try {
    const user = await authStore.login({
      email: email.value,
      password: password.value,
    });
    if (user.role === 'ANALISTA') {
      await router.push('/analista/dashboard');
    } else {
      await router.push('/cliente');
    }
  } catch (error) {
    errorMessage.value = extractApiErrorMessage(error, 'E-mail ou senha inválidos');
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <AppLayout>
    <div class="mx-auto mt-8 max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <h1 class="text-2xl font-bold text-slate-900">Entrar no Libera Aí</h1>
      <p class="mt-1 text-sm text-slate-600">
        Acesse sua conta para simular, solicitar ou analisar propostas de crédito.
      </p>

      <AlertBanner
        v-if="errorMessage"
        type="error"
        :message="errorMessage"
        class="mt-4"
      />

      <form class="mt-6 space-y-4" @submit.prevent="handleSubmit">
        <div>
          <label for="email" class="mb-1 block text-sm font-medium text-slate-700">E-mail</label>
          <input
            id="email"
            v-model="email"
            type="email"
            required
            autocomplete="email"
            placeholder="seu@email.com"
            class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
        </div>

        <div>
          <label for="password" class="mb-1 block text-sm font-medium text-slate-700">Senha</label>
          <input
            id="password"
            v-model="password"
            type="password"
            required
            autocomplete="current-password"
            placeholder="••••••••"
            class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
        </div>

        <button
          type="submit"
          :disabled="loading"
          class="w-full rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-60"
        >
          {{ loading ? 'Entrando...' : 'Entrar' }}
        </button>
      </form>

      <div class="mt-6 border-t border-slate-200 pt-4 text-center text-sm text-slate-600">
        <p>
          Ainda não tem conta?
          <RouterLink to="/register" class="font-semibold text-brand-600 hover:underline">
            Cadastre-se como cliente
          </RouterLink>
        </p>
        <p class="mt-2 text-xs text-slate-500">
          Deseja apenas simular parcelas antes?
          <RouterLink to="/simulador" class="font-medium text-brand-600 hover:underline">
            Abrir simulador público
          </RouterLink>
        </p>
      </div>
    </div>
  </AppLayout>
</template>
