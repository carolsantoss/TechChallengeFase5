<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import AlertBanner from '@/components/AlertBanner.vue';
import AppLayout from '@/components/AppLayout.vue';
import CurrencyInput from '@/components/CurrencyInput.vue';
import { extractApiErrorMessage } from '@/services/api';
import { creditService, type SimulationResult } from '@/services/credit.service';
import { MODALITY_LABELS, type CreditModality } from '@/types/credit';
import { formatCentsToBrl, formatPercent } from '@/utils/formatters';

const router = useRouter();

const modality = ref<CreditModality>('EMPRESTIMO_PESSOAL');
const requestedAmountCents = ref(1_000_000); // R$ 10.000,00
const installments = ref(12);
const monthlyIncomeCents = ref(500_000); // R$ 5.000,00

const loading = ref(false);
const errorMessage = ref('');
const result = ref<SimulationResult | null>(null);

const modalityOptions = Object.entries(MODALITY_LABELS) as Array<[CreditModality, string]>;

async function handleSimulate() {
  errorMessage.value = '';
  loading.value = true;
  try {
    result.value = await creditService.simulate({
      modality: modality.value,
      requestedAmountCents: requestedAmountCents.value,
      installments: installments.value,
      monthlyIncomeCents: monthlyIncomeCents.value,
    });
  } catch (error) {
    errorMessage.value = extractApiErrorMessage(error, 'Erro ao realizar simulação');
  } finally {
    loading.value = false;
  }
}

function goToNewRequest() {
  void router.push({
    path: '/cliente/solicitar',
    query: {
      modality: modality.value,
      amount: String(requestedAmountCents.value),
      installments: String(installments.value),
      income: String(monthlyIncomeCents.value),
    },
  });
}
</script>

<template>
  <AppLayout>
    <div class="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 class="text-2xl font-bold text-slate-900">Simulador de Crédito (Tabela Price)</h1>
        <p class="mt-1 text-sm text-slate-600">
          Simule parcelas fixas, juros mensais, custo total e comprometimento de renda antes de solicitar.
        </p>
      </div>

      <div class="grid gap-6 lg:grid-cols-12">
        <form
          class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4 lg:col-span-6"
          @submit.prevent="handleSimulate"
        >
          <div>
            <label for="modality" class="mb-1 block text-sm font-medium text-slate-700">
              Modalidade de crédito
            </label>
            <select
              id="modality"
              v-model="modality"
              class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            >
              <option v-for="[key, label] in modalityOptions" :key="key" :value="key">
                {{ label }}
              </option>
            </select>
          </div>

          <CurrencyInput
            id="requested-amount"
            v-model="requestedAmountCents"
            label="Valor desejado"
            required
          />

          <div>
            <label for="installments" class="mb-1 block text-sm font-medium text-slate-700">
              Prazo (número de parcelas)
            </label>
            <input
              id="installments"
              v-model.number="installments"
              type="number"
              min="1"
              max="360"
              required
              class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>

          <CurrencyInput
            id="monthly-income"
            v-model="monthlyIncomeCents"
            label="Renda mensal informada"
            required
          />

          <AlertBanner v-if="errorMessage" type="error" :message="errorMessage" />

          <button
            type="submit"
            :disabled="loading"
            class="w-full rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-60"
          >
            {{ loading ? 'Calculando...' : 'Simular Parcelas' }}
          </button>
        </form>

        <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-6">
          <h2 class="text-lg font-semibold text-slate-900">Resultado da Simulação</h2>

          <div
            v-if="!result"
            class="mt-6 flex h-56 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-500"
          >
            Preencha os dados ao lado e clique em "Simular Parcelas" para visualizar o cálculo pela Tabela Price.
          </div>

          <div v-else class="mt-4 space-y-4">
            <AlertBanner
              v-if="result.incomeCommitmentAlert"
              type="warning"
              title="Comprometimento acima de 30%"
              :message="`A parcela compromete ${formatPercent(result.incomeCommitmentRatio)} da sua renda mensal. A solicitação ficará sinalizada para análise detalhada.`"
            />

            <div class="rounded-xl bg-brand-50 p-4 border border-brand-100">
              <p class="text-xs font-medium uppercase tracking-wide text-brand-700">
                Valor da Parcela ({{ result.installments }}x fixas)
              </p>
              <p class="mt-1 text-3xl font-extrabold text-brand-900">
                {{ formatCentsToBrl(result.installmentCents) }}
              </p>
            </div>

            <dl class="grid grid-cols-2 gap-3 text-sm">
              <div class="rounded-lg border border-slate-200 p-3">
                <dt class="text-xs text-slate-500">Taxa de juros mensal</dt>
                <dd class="mt-0.5 font-semibold text-slate-900">
                  {{ formatPercent(result.monthlyInterestRate) }} a.m.
                </dd>
              </div>
              <div class="rounded-lg border border-slate-200 p-3">
                <dt class="text-xs text-slate-500">Comprometimento de renda</dt>
                <dd
                  class="mt-0.5 font-semibold"
                  :class="result.incomeCommitmentAlert ? 'text-rose-700' : 'text-emerald-700'"
                >
                  {{ formatPercent(result.incomeCommitmentRatio) }}
                </dd>
              </div>
              <div class="rounded-lg border border-slate-200 p-3">
                <dt class="text-xs text-slate-500">Custo total</dt>
                <dd class="mt-0.5 font-semibold text-slate-900">
                  {{ formatCentsToBrl(result.totalCostCents) }}
                </dd>
              </div>
              <div class="rounded-lg border border-slate-200 p-3">
                <dt class="text-xs text-slate-500">Total de juros</dt>
                <dd class="mt-0.5 font-semibold text-slate-900">
                  {{ formatCentsToBrl(result.totalInterestCents) }}
                </dd>
              </div>
            </dl>

            <button
              type="button"
              class="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700"
              @click="goToNewRequest"
            >
              Solicitar este crédito
            </button>
          </div>
        </div>
      </div>
    </div>
  </AppLayout>
</template>
