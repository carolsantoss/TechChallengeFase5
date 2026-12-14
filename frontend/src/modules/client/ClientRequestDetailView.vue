<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import AlertBanner from '@/components/AlertBanner.vue';
import AppLayout from '@/components/AppLayout.vue';
import FileUploader from '@/components/FileUploader.vue';
import HistoryTimeline from '@/components/HistoryTimeline.vue';
import RiskBadge from '@/components/RiskBadge.vue';
import StatusBadge from '@/components/StatusBadge.vue';
import { extractApiErrorMessage } from '@/services/api';
import { creditService } from '@/services/credit.service';
import { MODALITY_LABELS, type CreditRequestDetail } from '@/types/credit';
import { formatCentsToBrl, formatDateTime, formatPercent } from '@/utils/formatters';

const route = useRoute();
const requestId = computed(() => String(route.params.id));

const detail = ref<CreditRequestDetail | null>(null);
const loading = ref(true);
const actionLoading = ref(false);
const errorMessage = ref('');
const successMessage = ref('');

const commentText = ref('');
const complementaryFile = ref<File | null>(null);

const showObservationModal = ref<'cancel' | 'reject-proposal' | null>(null);
const modalObservation = ref('');

const canCancel = computed(() =>
  detail.value
    ? ['SOLICITADA', 'EM_ANALISE', 'PENDENTE_DOCUMENTACAO'].includes(detail.value.status)
    : false,
);

async function fetchDetail() {
  loading.value = true;
  errorMessage.value = '';
  try {
    detail.value = await creditService.getRequestDetail(requestId.value);
  } catch (error) {
    errorMessage.value = extractApiErrorMessage(error, 'Erro ao carregar solicitação');
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  void fetchDetail();
});

async function handleSendComment() {
  if (!commentText.value.trim() || !detail.value) return;
  actionLoading.value = true;
  errorMessage.value = '';
  successMessage.value = '';
  try {
    if (complementaryFile.value) {
      await creditService.uploadAttachment(
        detail.value.id,
        'COMPLEMENTAR',
        complementaryFile.value,
      );
      complementaryFile.value = null;
    }
    detail.value = await creditService.addComment(detail.value.id, commentText.value.trim());
    commentText.value = '';
    successMessage.value = 'Resposta registrada com sucesso.';
  } catch (error) {
    errorMessage.value = extractApiErrorMessage(error, 'Erro ao enviar comentário');
  } finally {
    actionLoading.value = false;
  }
}

async function handleAcceptProposal() {
  if (!detail.value) return;
  actionLoading.value = true;
  errorMessage.value = '';
  successMessage.value = '';
  try {
    detail.value = await creditService.acceptProposal(detail.value.id);
    successMessage.value = 'Proposta aceita! Crédito contratado com sucesso.';
  } catch (error) {
    errorMessage.value = extractApiErrorMessage(error, 'Não foi possível aceitar a proposta');
  } finally {
    actionLoading.value = false;
  }
}

async function handleConfirmObservationModal() {
  if (!detail.value || !modalObservation.value.trim() || !showObservationModal.value) return;
  actionLoading.value = true;
  errorMessage.value = '';
  successMessage.value = '';
  try {
    if (showObservationModal.value === 'cancel') {
      detail.value = await creditService.cancelRequest(
        detail.value.id,
        modalObservation.value.trim(),
      );
      successMessage.value = 'Solicitação cancelada.';
    } else {
      detail.value = await creditService.rejectProposal(
        detail.value.id,
        modalObservation.value.trim(),
      );
      successMessage.value = 'Proposta recusada e solicitação cancelada.';
    }
    showObservationModal.value = null;
    modalObservation.value = '';
  } catch (error) {
    errorMessage.value = extractApiErrorMessage(error, 'Erro ao processar operação');
  } finally {
    actionLoading.value = false;
  }
}

async function handleDownload(attachmentId: string, originalName: string) {
  if (!detail.value) return;
  try {
    await creditService.downloadAttachment(detail.value.id, attachmentId, originalName);
  } catch (error) {
    errorMessage.value = extractApiErrorMessage(error, 'Erro ao baixar arquivo');
  }
}
</script>

<template>
  <AppLayout>
    <div class="mx-auto max-w-5xl space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <RouterLink to="/cliente" class="text-sm font-medium text-brand-600 hover:underline">
          ← Voltar para minhas solicitações
        </RouterLink>
      </div>

      <AlertBanner v-if="errorMessage" type="error" :message="errorMessage" />
      <AlertBanner v-if="successMessage" type="success" :message="successMessage" />

      <div v-if="loading" class="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Carregando detalhes...
      </div>

      <template v-else-if="detail">
        <!-- Cabeçalho -->
        <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div class="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p class="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {{ MODALITY_LABELS[detail.modality] }}
              </p>
              <h1 class="mt-1 text-2xl font-bold text-slate-900">
                {{ formatCentsToBrl(detail.requestedAmountCents) }} em {{ detail.installments }}x
              </h1>
              <p class="mt-1 text-sm text-slate-600">{{ detail.purpose }}</p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <StatusBadge :status="detail.status" />
              <RiskBadge :risk-level="detail.riskLevel" />
            </div>
          </div>

          <dl class="mt-6 grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 text-sm sm:grid-cols-4">
            <div>
              <dt class="text-xs text-slate-500">Renda mensal</dt>
              <dd class="font-semibold text-slate-900">{{ formatCentsToBrl(detail.monthlyIncomeCents) }}</dd>
            </div>
            <div>
              <dt class="text-xs text-slate-500">Parcela estimada</dt>
              <dd class="font-semibold text-slate-900">
                {{ formatCentsToBrl(detail.estimatedInstallmentCents) }}
              </dd>
            </div>
            <div>
              <dt class="text-xs text-slate-500">Comprometimento</dt>
              <dd
                class="font-semibold"
                :class="detail.incomeCommitmentAlert ? 'text-rose-700' : 'text-emerald-700'"
              >
                {{ formatPercent(detail.incomeCommitmentRatio) }}
              </dd>
            </div>
            <div>
              <dt class="text-xs text-slate-500">Custo total est.</dt>
              <dd class="font-semibold text-slate-900">{{ formatCentsToBrl(detail.totalCostCents) }}</dd>
            </div>
          </dl>

          <div v-if="canCancel" class="mt-4 flex justify-end border-t border-slate-100 pt-4">
            <button
              type="button"
              class="rounded-lg border border-rose-300 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
              @click="showObservationModal = 'cancel'"
            >
              Cancelar Solicitação
            </button>
          </div>
        </div>

        <!-- Proposta Aprovada -->
        <div
          v-if="detail.status === 'APROVADA' && detail.proposal"
          class="rounded-2xl border-2 border-emerald-300 bg-emerald-50 p-6 shadow-sm"
        >
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h2 class="text-lg font-bold text-emerald-900">Proposta Aprovada Disponível</h2>
            <span class="text-xs font-semibold text-emerald-800">
              Válida até {{ formatDateTime(detail.expiresAt) }}
            </span>
          </div>
          <dl class="mt-4 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
            <div>
              <dt class="text-xs text-emerald-700">Valor aprovado</dt>
              <dd class="font-bold text-emerald-950">
                {{ formatCentsToBrl(detail.proposal.approvedAmountCents) }}
              </dd>
            </div>
            <div>
              <dt class="text-xs text-emerald-700">Parcela fixa</dt>
              <dd class="font-bold text-emerald-950">
                {{ detail.proposal.installments }}x de
                {{ formatCentsToBrl(detail.proposal.installmentAmountCents) }}
              </dd>
            </div>
            <div>
              <dt class="text-xs text-emerald-700">Taxa mensal</dt>
              <dd class="font-bold text-emerald-950">
                {{ formatPercent(detail.proposal.monthlyInterestRate ?? 0) }} a.m.
              </dd>
            </div>
            <div>
              <dt class="text-xs text-emerald-700">Custo total</dt>
              <dd class="font-bold text-emerald-950">
                {{ formatCentsToBrl(detail.proposal.totalCostCents) }}
              </dd>
            </div>
          </dl>
          <div class="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              :disabled="actionLoading"
              class="rounded-lg bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              @click="handleAcceptProposal"
            >
              Aceitar Proposta e Contratar
            </button>
            <button
              type="button"
              :disabled="actionLoading"
              class="rounded-lg border border-rose-300 bg-white px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50"
              @click="showObservationModal = 'reject-proposal'"
            >
              Recusar Proposta
            </button>
          </div>
        </div>

        <!-- Motivo de reprovação -->
        <AlertBanner
          v-if="detail.status === 'REPROVADA' && detail.proposal?.rejectionReason"
          type="error"
          title="Motivo da Reprovação"
          :message="detail.proposal.rejectionReason"
        />

        <!-- Pendência de Documentação -->
        <div
          v-if="detail.status === 'PENDENTE_DOCUMENTACAO'"
          class="rounded-2xl border-2 border-amber-300 bg-amber-50 p-6 shadow-sm space-y-4"
        >
          <h2 class="text-lg font-bold text-amber-900">Documentação Complementar Solicitada</h2>
          <p class="text-sm text-amber-800">
            Envie o documento solicitado e responda abaixo para retornar sua solicitação para análise.
          </p>
          <FileUploader
            label="Anexar documento complementar"
            @file-selected="(f) => (complementaryFile = f)"
            @error="(msg) => (errorMessage = msg)"
          />
        </div>

        <div class="grid gap-6 lg:grid-cols-2">
          <!-- Anexos e Comentários -->
          <div class="space-y-6">
            <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 class="text-base font-bold text-slate-900">Documentos Anexados</h2>
              <p v-if="detail.attachments.length === 0" class="mt-2 text-sm text-slate-500">
                Nenhum documento anexado.
              </p>
              <ul v-else class="mt-3 divide-y divide-slate-100">
                <li
                  v-for="att in detail.attachments"
                  :key="att.id"
                  class="flex items-center justify-between py-2.5 text-sm"
                >
                  <div>
                    <p class="font-medium text-slate-800">{{ att.originalName }}</p>
                    <p class="text-xs text-slate-500">
                      {{ att.docType }} • {{ (att.sizeBytes / 1024).toFixed(1) }} KB
                    </p>
                  </div>
                  <button
                    type="button"
                    class="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    @click="handleDownload(att.id, att.originalName)"
                  >
                    Baixar
                  </button>
                </li>
              </ul>
            </div>

            <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 class="text-base font-bold text-slate-900">Comentários</h2>
              <div class="mt-3 space-y-3">
                <p v-if="detail.comments.length === 0" class="text-sm text-slate-500">
                  Nenhum comentário registrado.
                </p>
                <div
                  v-for="c in detail.comments"
                  :key="c.id"
                  class="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm"
                >
                  <div class="flex items-center justify-between text-xs text-slate-500">
                    <span class="font-semibold text-slate-800">
                      {{ c.authorName }} ({{ c.authorRole }})
                    </span>
                    <span>{{ formatDateTime(c.createdAt) }}</span>
                  </div>
                  <p class="mt-1 text-slate-700">{{ c.content }}</p>
                </div>
              </div>

              <form class="mt-4 space-y-2" @submit.prevent="handleSendComment">
                <textarea
                  v-model="commentText"
                  rows="2"
                  required
                  placeholder="Escreva um comentário ou resposta ao analista..."
                  class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
                <button
                  type="submit"
                  :disabled="actionLoading"
                  class="rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
                >
                  {{ detail.status === 'PENDENTE_DOCUMENTACAO' ? 'Enviar Resposta e Reenviar para Análise' : 'Adicionar Comentário' }}
                </button>
              </form>
            </div>
          </div>

          <!-- Histórico Imutável -->
          <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 class="mb-4 text-base font-bold text-slate-900">Histórico Imutável de Status</h2>
            <HistoryTimeline :history="detail.statusHistory" />
          </div>
        </div>
      </template>

      <!-- Modal de Observação Obrigatória -->
      <div
        v-if="showObservationModal"
        class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      >
        <div class="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
          <h3 class="text-lg font-bold text-slate-900">
            {{ showObservationModal === 'cancel' ? 'Cancelar Solicitação' : 'Recusar Proposta' }}
          </h3>
          <p class="mt-1 text-sm text-slate-600">
            Informe o motivo (obrigatório para registro no histórico auditável).
          </p>
          <textarea
            v-model="modalObservation"
            rows="3"
            required
            placeholder="Descreva o motivo..."
            class="mt-4 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
          />
          <div class="mt-4 flex justify-end gap-2">
            <button
              type="button"
              class="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
              @click="showObservationModal = null"
            >
              Voltar
            </button>
            <button
              type="button"
              :disabled="actionLoading || !modalObservation.trim()"
              class="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              @click="handleConfirmObservationModal"
            >
              Confirmar
            </button>
          </div>
        </div>
      </div>
    </div>
  </AppLayout>
</template>
