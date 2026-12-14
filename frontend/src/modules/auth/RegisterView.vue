<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import AlertBanner from '@/components/AlertBanner.vue';
import AppLayout from '@/components/AppLayout.vue';
import { extractApiErrorMessage } from '@/services/api';
import { useAuthStore } from '@/stores/auth.store';
import { formatCpfMask, isValidCpf, sanitizeCpf } from '@/utils/cpf';

const authStore = useAuthStore();
const router = useRouter();

const name = ref('');
const cpfDisplay = ref('');
const email = ref('');
const password = ref('');
const loading = ref(false);
const errorMessage = ref('');
const successMessage = ref('');

const cpfDigits = computed(() => sanitizeCpf(cpfDisplay.value));
const cpfTouched = computed(() => cpfDigits.value.length > 0);
const cpfIsValid = computed(() => isValidCpf(cpfDigits.value));

function onCpfInput(event: Event) {
  const input = event.target as HTMLInputElement;
  cpfDisplay.value = formatCpfMask(input.value);
}

async function handleSubmit() {
  errorMessage.value = '';
  successMessage.value = '';

  if (!cpfIsValid.value) {
    errorMessage.value = 'Informe um CPF válido com 11 dígitos.';
    return;
  }

  loading.value = true;
  try {
    await authStore.register({
      name: name.value.trim(),
      cpf: cpfDigits.value,
      email: email.value.trim(),
      password: password.value,
    });
    successMessage.value = 'Cadastro realizado! Redirecionando para login...';
    setTimeout(() => {
      void router.push('/login');
    }, 1000);
  } catch (error) {
    errorMessage.value = extractApiErrorMessage(error, 'Não foi possível concluir o cadastro');
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <AppLayout>
    <div class="mx-auto mt-6 max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <h1 class="text-2xl font-bold text-slate-900">Criar Conta</h1>
      <p class="mt-1 text-sm text-slate-600">
        Cadastre-se como cliente para solicitar e acompanhar seus pedidos de crédito.
      </p>

      <AlertBanner v-if="errorMessage" type="error" :message="errorMessage" class="mt-4" />
      <AlertBanner v-if="successMessage" type="success" :message="successMessage" class="mt-4" />

      <form class="mt-6 space-y-4" @submit.prevent="handleSubmit">
        <div>
          <label for="name" class="mb-1 block text-sm font-medium text-slate-700">Nome completo</label>
          <input
            id="name"
            v-model="name"
            type="text"
            required
            minlength="3"
            placeholder="Maria da Silva"
            class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
        </div>

        <div>
          <label for="cpf" class="mb-1 block text-sm font-medium text-slate-700">CPF</label>
          <input
            id="cpf"
            :value="cpfDisplay"
            type="text"
            inputmode="numeric"
            required
            maxlength="14"
            placeholder="000.000.000-00"
            class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            @input="onCpfInput"
          />
          <p v-if="cpfTouched && !cpfIsValid" class="mt-1 text-xs text-rose-600">
            CPF inválido. Verifique os dígitos informados.
          </p>
        </div>

        <div>
          <label for="email" class="mb-1 block text-sm font-medium text-slate-700">E-mail</label>
          <input
            id="email"
            v-model="email"
            type="email"
            required
            placeholder="maria@email.com"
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
            minlength="6"
            placeholder="Mínimo 6 caracteres"
            class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
        </div>

        <button
          type="submit"
          :disabled="loading"
          class="w-full rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-60"
        >
          {{ loading ? 'Cadastrando...' : 'Cadastrar' }}
        </button>
      </form>

      <p class="mt-6 border-t border-slate-200 pt-4 text-center text-sm text-slate-600">
        Já possui conta?
        <RouterLink to="/login" class="font-semibold text-brand-600 hover:underline">
          Fazer login
        </RouterLink>
      </p>
    </div>
  </AppLayout>
</template>
