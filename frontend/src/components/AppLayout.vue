<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth.store';

const authStore = useAuthStore();
const router = useRouter();
const mobileMenuOpen = ref(false);

const navItems = computed(() => {
  if (authStore.isAnalyst) {
    return [
      { label: 'Dashboard', to: '/analista/dashboard' },
      { label: 'Fila de Solicitações', to: '/analista/solicitacoes' },
    ];
  }
  if (authStore.isClient) {
    return [
      { label: 'Simulador', to: '/simulador' },
      { label: 'Nova Solicitação', to: '/cliente/solicitar' },
      { label: 'Minhas Solicitações', to: '/cliente' },
    ];
  }
  return [
    { label: 'Simulador', to: '/simulador' },
    { label: 'Entrar', to: '/login' },
    { label: 'Criar Conta', to: '/register' },
  ];
});

function handleLogout() {
  authStore.logout();
  void router.push('/login');
}
</script>

<template>
  <div class="min-h-screen flex flex-col bg-slate-50">
    <header class="border-b border-slate-200 bg-white shadow-sm">
      <div class="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <div class="flex items-center gap-6">
          <RouterLink
            :to="authStore.isAnalyst ? '/analista/dashboard' : authStore.isClient ? '/cliente' : '/simulador'"
            class="flex items-center gap-2 text-lg font-bold tracking-tight text-brand-700"
          >
            <span class="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-sm font-extrabold text-white">
              LA
            </span>
            <span>Libera Aí</span>
          </RouterLink>

          <nav class="hidden md:flex items-center gap-1">
            <RouterLink
              v-for="item in navItems"
              :key="item.to"
              :to="item.to"
              class="rounded-md px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
              active-class="bg-brand-50 text-brand-700"
            >
              {{ item.label }}
            </RouterLink>
          </nav>
        </div>

        <div class="flex items-center gap-3">
          <div v-if="authStore.isAuthenticated" class="hidden sm:flex items-center gap-3">
            <div class="text-right">
              <p class="text-sm font-semibold text-slate-800">{{ authStore.user?.name }}</p>
              <p class="text-xs text-slate-500">
                {{ authStore.user?.role === 'ANALISTA' ? 'Analista de Crédito' : 'Cliente' }}
              </p>
            </div>
            <button
              type="button"
              class="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              @click="handleLogout"
            >
              Sair
            </button>
          </div>

          <button
            type="button"
            class="rounded-md p-2 text-slate-600 hover:bg-slate-100 md:hidden"
            aria-label="Abrir menu"
            @click="mobileMenuOpen = !mobileMenuOpen"
          >
            ☰
          </button>
        </div>
      </div>

      <div v-if="mobileMenuOpen" class="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
        <nav class="flex flex-col gap-1">
          <RouterLink
            v-for="item in navItems"
            :key="item.to"
            :to="item.to"
            class="rounded-md px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            active-class="bg-brand-50 text-brand-700"
            @click="mobileMenuOpen = false"
          >
            {{ item.label }}
          </RouterLink>
          <button
            v-if="authStore.isAuthenticated"
            type="button"
            class="mt-2 rounded-md border border-slate-300 px-3 py-2 text-left text-sm font-semibold text-rose-700 hover:bg-rose-50"
            @click="handleLogout"
          >
            Sair ({{ authStore.user?.name }})
          </button>
        </nav>
      </div>
    </header>

    <main class="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
      <slot />
    </main>
  </div>
</template>
