<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import AlertBanner from '@/components/AlertBanner.vue';
import AppLayout from '@/components/AppLayout.vue';
import CurrencyInput from '@/components/CurrencyInput.vue';
import RiskBadge from '@/components/RiskBadge.vue';
import StatusBadge from '@/components/StatusBadge.vue';
import { analystService } from '@/services/analyst.service';
import { extractApiErrorMessage } from '@/services/api';
import {
  MODALITY_LABELS,
  RISK_LABELS,
  STATUS_LABELS,
  type CreditModality,
  type CreditRequestSummary,
  type CreditStatus,
  type RiskLevel,
} from '@/types/credit';
import { formatCentsToBrl, formatDate } from '@/utils/formatters';

const items = ref<CreditRequestSummary[]>([]);
const total = ref(0);
const loading = ref(true);
const errorMessage = ref('');

const filters = reactive<{
  modality: CreditModality | '';
  status: CreditStatus | '';
  riskLevel: RiskLevel | '';
  minAmountCents: number;
  maxAmountCents: number;
  onlyIncomeAlert: boolean;
}>({
  modality: '',
  status: '',
  riskLevel: '',
  minAmountCents: 0,
  maxAmountCents: 0,
  onlyIncomeAlert: false,
});

const modalityOptions = Object.entries(MODALITY_LABELS) as Array<[CreditModality, string]>;
const statusOptions = Object.entries(STATUS_LABELS) as Array<[CreditStatus, string]>;
const riskOptions = Object.entries(RISK_LABELS) as Array<[RiskLevel, string]>;

async function loadQueue() {
  loading.value = true;
  errorMessage.value = '';
  try {
    const res = await analystService.listRequests({
      modality: filters.modality || undefined,
      status: filters.status || undefined,
      riskLevel: filters.riskLevel || undefined,
      minAmountCents: filters.minAmountCents > 0 ? filters.minAmountCents : undefined,
      maxAmountCents: filters.maxAmountCents > 0 ? filters.maxAmountCents : undefined,
      incomeAlert: filters.onlyIncomeAlert ? true : undefined,
      page: 1,
      limit: 50,
    });
    items.value = res.items;
    total.value = res.total;
  } catch (error) {
    errorMessage.value = extractApiErrorMessage(error, 'Erro ao carregar fila de solicitações');
  } finally {
    loading.value = false;
  }
}

function resetFilters() {
  filters.modality = '';
  filters.status = '';
  filters.riskLevel = '';
  filters.minAmountCents = 0;
  filters.maxAmountCents = 0;
  filters.onlyIncomeAlert = false;
  void loadQueue();
}

onMounted(() => {
  void loadQueue();
});
</script>

<template>
  <AppLayout>
    <div class="space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold text-slate-900">Fila de Análise de Crédito</h1>
          <p class="mt-1 text-sm text-slate-600">
            {{ total }} solicitação(ões) encontrada(s). Dados pessoais exibidos com mascaramento LGPD.
          </p>
        </div>
        <RouterLink
          to="/analista/dashboard"
          class="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
        >
          Ver Dashboard
        </RouterLink>
      </div>

      <!-- Filtros -->
      <form
        class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-4"
        @submit.prevent="loadQueue"
      >
        <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label for="filter-modality" class="mb-1 block text-xs font-medium text-slate-600">
              Modalidade
            </label>
            <select
              id="filter-modality"
              v-model="filters.modality"
              class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">Todas</option>
              <option v-for="[key, label] in modalityOptions" :key="key" :value="key">
                {{ label }}
              </option>
            </select>
          </div>

          <div>
            <label for="filter-status" class="mb-1 block text-xs font-medium text-slate-600">
              Status
            </label>
            <select
              id="filter-status"
              v-model="filters.status"
              class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">Todos</option>
              <option v-for="[key, label] in statusOptions" :key="key" :value="key">
                {{ label }}
              </option>
            </select>
          </div>

          <div>
            <label for="filter-risk" class="mb-1 block text-xs font-medium text-slate-600">
              Risco
            </label>
            <select
              id="filter-risk"
              v-model="filters.riskLevel"
              class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">Todos</option>
              <option v-for="[key, label] in riskOptions" :key="key" :value="key">
                {{ label }}
              </option>
            </select>
          </div>

          <CurrencyInput
            id="filter-min"
            v-model="filters.minAmountCents"
            label="Valor mínimo"
          />

          <CurrencyInput
            id="filter-max"
            v-model="filters.maxAmountCents"
            label="Valor máximo"
          />
        </div>

        <div class="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <label class="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
            <input
              v-model="filters.onlyIncomeAlert"
              type="checkbox"
              class="h-4 w-4 rounded border-slate-300 text-brand-600"
            />
            Somente solicitações com alerta de renda (&gt; 30%)
          </label>

          <div class="flex gap-2">
            <button
              type="button"
              class="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
              @click="resetFilters"
            >
              Limpar
            </button>
            <button
              type="submit"
              class="rounded-lg bg-brand-600 px-4 py-1.5 text-sm font-semibold text-white hover:bg-brand-700"
            >
              Aplicar Filtros
            </button>
          </div>
        </div>
      </form>

      <AlertBanner v-if="errorMessage" type="error" :message="errorMessage" />

      <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div v-if="loading" class="p-8 text-center text-sm text-slate-500">
          Carregando solicitações...
        </div>

        <div v-else-if="items.length === 0" class="p-8 text-center text-sm text-slate-500">
          Nenhuma solicitação encontrada para os filtros selecionados.
        </div>

        <div v-else class="overflow-x-auto">
          <table class="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead class="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
              <tr>
                <th class="px-4 py-3">Cliente (LGPD)</th>
                <th class="px-4 py-3">Modalidade</th>
                <th class="px-4 py-3">Valor / Parcela</th>
                <th class="px-4 py-3">Status</th>
                <th class="px-4 py-3">Risco</th>
                <th class="px-4 py-3">Analista</th>
                <th class="px-4 py-3">Data</th>
                <th class="px-4 py-3 text-right">Ação</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              <tr v-for="item in items" :key="item.id" class="hover:bg-slate-50">
                <td class="px-4 py-3">
                  <p class="font-semibold text-slate-900">{{ item.client.name }}</p>
                  <p class="text-xs text-slate-500">{{ item.client.cpf }}</p>
                </td>
                <td class="px-4 py-3 text-slate-700">
                  {{ MODALITY_LABELS[item.modality] }}
                </td>
                <td class="px-4 py-3">
                  <p class="font-semibold text-slate-900">
                    {{ formatCentsToBrl(item.requestedAmountCents) }} ({{ item.installments }}x)
                  </p>
                  <span
                    v-if="item.incomeCommitmentAlert"
                    class="mt-1 inline-flex items-center rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-800"
                  >
                    Alerta Renda &gt;30%
                  </span>
                </td>
                <td class="px-4 py-3">
                  <StatusBadge :status="item.status" />
                </td>
                <td class="px-4 py-3">
                  <RiskBadge :risk-level="item.riskLevel" />
                </td>
                <td class="px-4 py-3 text-xs text-slate-600">
                  {{ item.analyst?.name ?? 'Não atribuído' }}
                </td>
                <td class="px-4 py-3 text-xs text-slate-500">
                  {{ formatDate(item.createdAt) }}
                </td>
                <td class="px-4 py-3 text-right">
                  <RouterLink
                    :to="`/analista/solicitacoes/${item.id}`"
                    class="inline-flex rounded-lg bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-100"
                  >
                    Analisar →
                  </RouterLink>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </AppLayout>
</template>
