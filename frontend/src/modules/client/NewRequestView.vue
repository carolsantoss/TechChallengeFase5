<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AlertBanner from '@/components/AlertBanner.vue';
import AppLayout from '@/components/AppLayout.vue';
import CurrencyInput from '@/components/CurrencyInput.vue';
import FileUploader from '@/components/FileUploader.vue';
import { extractApiErrorMessage } from '@/services/api';
import { creditService } from '@/services/credit.service';
import { MODALITY_LABELS, type CreditModality } from '@/types/credit';

const route = useRoute();
const router = useRouter();

const modality = ref<CreditModality>('EMPRESTIMO_PESSOAL');
const requestedAmountCents = ref(1_000_000);
const installments = ref(12);
const monthlyIncomeCents = ref(500_000);
const purpose = ref('');

const identityFile = ref<File | null>(null);
const incomeFile = ref<File | null>(null);

const loading = ref(false);
const errorMessage = ref('');
const modalityOptions = Object.entries(MODALITY_LABELS) as Array<[CreditModality, string]>;

onMounted(() => {
  const q = route.query;
  if (typeof q.modality === 'string' && q.modality in MODALITY_LABELS) {
    modality.value = q.modality as CreditModality;
  }
  if (typeof q.amount === 'string' && Number(q.amount) > 0) {
    requestedAmountCents.value = Number(q.amount);
  }
  if (typeof q.installments === 'string' && Number(q.installments) >= 1) {
    installments.value = Number(q.installments);
  }
  if (typeof q.income === 'string' && Number(q.income) > 0) {
    monthlyIncomeCents.value = Number(q.income);
  }
});

async function handleSubmit() {
  errorMessage.value = '';
  loading.value = true;
  try {
    const created = await creditService.createRequest({
      modality: modality.value,
      purpose: purpose.value.trim(),
      requestedAmountCents: requestedAmountCents.value,
      installments: installments.value,
      monthlyIncomeCents: monthlyIncomeCents.value,
    });

    if (identityFile.value) {
      await creditService.uploadAttachment(created.id, 'IDENTIDADE', identityFile.value);
    }
    if (incomeFile.value) {
      await creditService.uploadAttachment(created.id, 'RENDA', incomeFile.value);
    }

    await router.push(`/cliente/solicitacoes/${created.id}`);
  } catch (error) {
    errorMessage.value = extractApiErrorMessage(error, 'Não foi possível registrar a solicitação');
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <AppLayout>
    <div class="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 class="text-2xl font-bold text-slate-900">Nova Solicitação de Crédito</h1>
        <p class="mt-1 text-sm text-slate-600">
          Informe os detalhes do pedido e anexe os comprovantes para agilizar a análise.
        </p>
      </div>

      <form
        class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
        @submit.prevent="handleSubmit"
      >
        <div>
          <label for="req-modality" class="mb-1 block text-sm font-medium text-slate-700">
            Modalidade
          </label>
          <select
            id="req-modality"
            v-model="modality"
            class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          >
            <option v-for="[key, label] in modalityOptions" :key="key" :value="key">
              {{ label }}
            </option>
          </select>
        </div>

        <div class="grid gap-4 sm:grid-cols-2">
          <CurrencyInput
            id="req-amount"
            v-model="requestedAmountCents"
            label="Valor solicitado"
            required
          />
          <div>
            <label for="req-installments" class="mb-1 block text-sm font-medium text-slate-700">
              Parcelas
            </label>
            <input
              id="req-installments"
              v-model.number="installments"
              type="number"
              min="1"
              max="360"
              required
              class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>
        </div>

        <CurrencyInput
          id="req-income"
          v-model="monthlyIncomeCents"
          label="Renda mensal"
          required
        />

        <div>
          <label for="req-purpose" class="mb-1 block text-sm font-medium text-slate-700">
            Finalidade do crédito
          </label>
          <textarea
            id="req-purpose"
            v-model="purpose"
            rows="3"
            required
            minlength="3"
            maxlength="500"
            placeholder="Ex.: Reforma residencial, unificação de dívidas, capital de giro..."
            class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
        </div>

        <div class="grid gap-4 border-t border-slate-200 pt-4 sm:grid-cols-2">
          <FileUploader
            label="Documento de Identidade (RG/CNH)"
            @file-selected="(f) => (identityFile = f)"
            @error="(msg) => (errorMessage = msg)"
          />
          <FileUploader
            label="Comprovante de Renda (Holerite/IRPF)"
            @file-selected="(f) => (incomeFile = f)"
            @error="(msg) => (errorMessage = msg)"
          />
        </div>

        <AlertBanner v-if="errorMessage" type="error" :message="errorMessage" />

        <div class="flex items-center justify-end gap-3 pt-2">
          <RouterLink
            to="/cliente"
            class="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            Cancelar
          </RouterLink>
          <button
            type="submit"
            :disabled="loading"
            class="rounded-lg bg-brand-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-60"
          >
            {{ loading ? 'Enviando...' : 'Enviar Solicitação' }}
          </button>
        </div>
      </form>
    </div>
  </AppLayout>
</template>
