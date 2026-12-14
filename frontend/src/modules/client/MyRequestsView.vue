<script setup lang="ts">
import { onMounted, ref } from 'vue';
import AlertBanner from '@/components/AlertBanner.vue';
import AppLayout from '@/components/AppLayout.vue';
import StatusBadge from '@/components/StatusBadge.vue';
import { extractApiErrorMessage } from '@/services/api';
import { creditService } from '@/services/credit.service';
import { MODALITY_LABELS, type CreditRequestSummary } from '@/types/credit';
import { formatCentsToBrl, formatDate } from '@/utils/formatters';

const items = ref<CreditRequestSummary[]>([]);
const loading = ref(true);
const errorMessage = ref('');

onMounted(async () => {
  try {
    const res = await creditService.listMyRequests(1, 50);
    items.value = res.items;
  } catch (error) {
    errorMessage.value = extractApiErrorMessage(error, 'Erro ao carregar suas solicitações');
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <AppLayout>
    <div class="space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold text-slate-900">Minhas Solicitações</h1>
          <p class="mt-1 text-sm text-slate-600">
            Acompanhe o andamento, responda pendências e consulte suas propostas.
          </p>
        </div>
        <div class="flex gap-2">
          <RouterLink
            to="/simulador"
            class="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            Simular Crédito
          </RouterLink>
          <RouterLink
            to="/cliente/solicitar"
            class="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
          >
            + Nova Solicitação
          </RouterLink>
        </div>
      </div>

      <AlertBanner v-if="errorMessage" type="error" :message="errorMessage" />

      <div v-if="loading" class="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Carregando solicitações...
      </div>

      <div
        v-else-if="items.length === 0"
        class="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center"
      >
        <p class="text-base font-medium text-slate-800">Você ainda não possui solicitações.</p>
        <p class="mt-1 text-sm text-slate-500">
          Simule um valor ou crie uma nova solicitação de crédito agora mesmo.
        </p>
        <RouterLink
          to="/cliente/solicitar"
          class="mt-4 inline-block rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
        >
          Solicitar Crédito
        </RouterLink>
      </div>

      <div v-else class="grid gap-4 md:grid-cols-2">
        <div
          v-for="item in items"
          :key="item.id"
          class="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-brand-300"
        >
          <div class="flex items-start justify-between gap-2">
            <div>
              <span class="text-xs font-medium text-slate-500">
                {{ MODALITY_LABELS[item.modality] }}
              </span>
              <h2 class="mt-0.5 text-base font-semibold text-slate-900">
                {{ formatCentsToBrl(item.requestedAmountCents) }} em {{ item.installments }}x
              </h2>
            </div>
            <StatusBadge :status="item.status" />
          </div>

          <p class="mt-2 line-clamp-2 text-sm text-slate-600">{{ item.purpose }}</p>

          <div class="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
            <span>Parcela est.: <strong class="text-slate-800">{{ formatCentsToBrl(item.estimatedInstallmentCents) }}</strong></span>
            <span>Criada em {{ formatDate(item.createdAt) }}</span>
          </div>

          <div class="mt-4 flex items-center justify-between">
            <span
              v-if="item.incomeCommitmentAlert"
              class="rounded bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800"
            >
              Renda &gt; 30%
            </span>
            <span v-else />
            <RouterLink
              :to="`/cliente/solicitacoes/${item.id}`"
              class="text-sm font-semibold text-brand-600 hover:underline"
            >
              Ver detalhes →
            </RouterLink>
          </div>
        </div>
      </div>
    </div>
  </AppLayout>
</template>
