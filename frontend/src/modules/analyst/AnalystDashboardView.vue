<script setup lang="ts">
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Title,
  Tooltip,
} from 'chart.js';
import { computed, onMounted, ref } from 'vue';
import { Bar, Doughnut } from 'vue-chartjs';
import AlertBanner from '@/components/AlertBanner.vue';
import AppLayout from '@/components/AppLayout.vue';
import { analystService, type DashboardMetrics } from '@/services/analyst.service';
import { extractApiErrorMessage } from '@/services/api';
import { MODALITY_LABELS, STATUS_LABELS, type CreditStatus } from '@/types/credit';
import { formatCentsToBrl } from '@/utils/formatters';

ChartJS.register(Title, Tooltip, Legend, BarElement, CategoryScale, LinearScale, ArcElement);

const metrics = ref<DashboardMetrics | null>(null);
const loading = ref(true);
const errorMessage = ref('');

onMounted(async () => {
  try {
    metrics.value = await analystService.getDashboard();
  } catch (error) {
    errorMessage.value = extractApiErrorMessage(error, 'Erro ao carregar indicadores');
  } finally {
    loading.value = false;
  }
});

const modalityChartData = computed(() => {
  if (!metrics.value) return { labels: [], datasets: [] };
  return {
    labels: metrics.value.byModality.map((m) => MODALITY_LABELS[m.modality]),
    datasets: [
      {
        label: 'Solicitações',
        backgroundColor: '#1d4ed8',
        data: metrics.value.byModality.map((m) => m.count),
      },
    ],
  };
});

const statusChartData = computed(() => {
  if (!metrics.value) return { labels: [], datasets: [] };
  const entries = Object.entries(metrics.value.countByStatus) as Array<[CreditStatus, number]>;
  return {
    labels: entries.map(([s]) => STATUS_LABELS[s]),
    datasets: [
      {
        backgroundColor: [
          '#0284c7',
          '#4f46e5',
          '#d97706',
          '#10b981',
          '#e11d48',
          '#15803d',
          '#64748b',
        ],
        data: entries.map(([, count]) => count),
      },
    ],
  };
});
</script>

<template>
  <AppLayout>
    <div class="space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold text-slate-900">Dashboard de Crédito</h1>
          <p class="mt-1 text-sm text-slate-600">
            Indicadores gerenciais em tempo real da carteira de solicitações.
          </p>
        </div>
        <RouterLink
          to="/analista/solicitacoes"
          class="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
        >
          Abrir Fila de Análise
        </RouterLink>
      </div>

      <AlertBanner v-if="errorMessage" type="error" :message="errorMessage" />

      <div v-if="loading" class="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Carregando indicadores...
      </div>

      <template v-else-if="metrics">
        <!-- 4 KPI Cards -->
        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Volume Solicitado</p>
            <p class="mt-2 text-2xl font-extrabold text-slate-900">
              {{ formatCentsToBrl(metrics.totalRequestedCents) }}
            </p>
          </div>

          <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Volume Aprovado</p>
            <p class="mt-2 text-2xl font-extrabold text-emerald-700">
              {{ formatCentsToBrl(metrics.totalApprovedCents) }}
            </p>
          </div>

          <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Taxa de Aprovação</p>
            <p class="mt-2 text-2xl font-extrabold text-brand-700">
              {{ metrics.approvalRatePercent.toFixed(1).replace('.', ',') }}%
            </p>
          </div>

          <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p class="text-xs font-medium uppercase tracking-wide text-slate-500">
              Tempo Médio de Análise
            </p>
            <p class="mt-2 text-2xl font-extrabold text-slate-900">
              {{ metrics.avgAnalysisTimeHours.toFixed(1).replace('.', ',') }} h
            </p>
          </div>
        </div>

        <!-- Gráficos -->
        <div class="grid gap-6 lg:grid-cols-2">
          <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 class="mb-4 text-base font-bold text-slate-900">Solicitações por Modalidade</h2>
            <div class="h-72">
              <Bar
                :data="modalityChartData"
                :options="{ responsive: true, maintainAspectRatio: false }"
              />
            </div>
          </div>

          <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 class="mb-4 text-base font-bold text-slate-900">Distribuição por Status</h2>
            <div class="h-72">
              <Doughnut
                :data="statusChartData"
                :options="{ responsive: true, maintainAspectRatio: false }"
              />
            </div>
          </div>
        </div>
      </template>
    </div>
  </AppLayout>
</template>
