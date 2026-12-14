<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute } from 'vue-router';
import AlertBanner from '@/components/AlertBanner.vue';
import AppLayout from '@/components/AppLayout.vue';
import CurrencyInput from '@/components/CurrencyInput.vue';
import HistoryTimeline from '@/components/HistoryTimeline.vue';
import RiskBadge from '@/components/RiskBadge.vue';
import StatusBadge from '@/components/StatusBadge.vue';
import { analystService } from '@/services/analyst.service';
import { extractApiErrorMessage } from '@/services/api';
import { creditService } from '@/services/credit.service';
import {
  MODALITY_LABELS,
  type CreditRequestDetail,
  type RiskLevel,
} from '@/types/credit';
import { formatCentsToBrl, formatDateTime, formatPercent } from '@/utils/formatters';

const route = useRoute();
const requestId = computed(() => String(route.params.id));

const detail = ref<CreditRequestDetail | null>(null);
const loading = ref(true);
const actionLoading = ref(false);
const errorMessage = ref('');
const successMessage = ref('');

const commentText = ref('');
const activeModal = ref<'docs' | 'approve' | 'reject' | null>(null);
const docsObservation = ref('');
const rejectionReason = ref('');

const approveForm = reactive({
  approvedAmountCents: 0,
  monthlyInterestPercent: 2.0,
  installments: 12,
  observation: '',
});

const isFinalState = computed(() =>
  detail.value
    ? ['REPROVADA', 'CONTRATADA', 'CANCELADA'].includes(detail.value.status)
    : true,
);

const canAssign = computed(() =>
  detail.value
    ? detail.value.status === 'SOLICITADA' || detail.value.status === 'PENDENTE_DOCUMENTACAO'
    : false,
);

const canDecideOrRequestDocs = computed(() => detail.value?.status === 'EM_ANALISE');

const previewInstallmentCents = computed(() => {
  const pv = approveForm.approvedAmountCents;
  const i = approveForm.monthlyInterestPercent / 100;
  const n = approveForm.installments;
  if (pv <= 0 || n < 1 || i < 0) return 0;
  if (i === 0) return Math.round(pv / n);
  const pmt = (pv * i) / (1 - Math.pow(1 + i, -n));
  return Math.round(pmt);
});

async function fetchDetail() {
  loading.value = true;
  errorMessage.value = '';
  try {
    detail.value = await creditService.getRequestDetail(requestId.value);
    approveForm.approvedAmountCents = detail.value.requestedAmountCents;
    approveForm.installments = detail.value.installments;
    approveForm.monthlyInterestPercent = Number(
      (detail.value.estimatedInterestRate * 100).toFixed(2),
    );
  } catch (error) {
    errorMessage.value = extractApiErrorMessage(error, 'Erro ao carregar solicitação');
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  void fetchDetail();
});

async function handleAssign() {
  if (!detail.value) return;
  actionLoading.value = true;
  errorMessage.value = '';
  successMessage.value = '';
  try {
    detail.value = await analystService.assignToMe(detail.value.id);
    successMessage.value = 'Solicitação atribuída e movida para análise.';
  } catch (error) {
    errorMessage.value = extractApiErrorMessage(error, 'Erro ao assumir análise');
  } finally {
    actionLoading.value = false;
  }
}

async function handleClassifyRisk(riskLevel: RiskLevel) {
  if (!detail.value) return;
  actionLoading.value = true;
  errorMessage.value = '';
  successMessage.value = '';
  try {
    detail.value = await analystService.classifyRisk(detail.value.id, riskLevel);
    successMessage.value = `Risco classificado como ${riskLevel}.`;
  } catch (error) {
    errorMessage.value = extractApiErrorMessage(error, 'Erro ao classificar risco');
  } finally {
    actionLoading.value = false;
  }
}

async function handleRequestDocuments() {
  if (!detail.value || !docsObservation.value.trim()) return;
  actionLoading.value = true;
  errorMessage.value = '';
  try {
    detail.value = await analystService.requestDocuments(
      detail.value.id,
      docsObservation.value.trim(),
    );
    activeModal.value = null;
    docsObservation.value = '';
    successMessage.value = 'Documentação complementar solicitada ao cliente.';
  } catch (error) {
    errorMessage.value = extractApiErrorMessage(error, 'Erro ao solicitar documentação');
  } finally {
    actionLoading.value = false;
  }
}

async function handleApprove() {
  if (!detail.value) return;
  actionLoading.value = true;
  errorMessage.value = '';
  try {
    detail.value = await analystService.approve(detail.value.id, {
      approvedAmountCents: approveForm.approvedAmountCents,
      monthlyInterestRate: Number((approveForm.monthlyInterestPercent / 100).toFixed(4)),
      installments: approveForm.installments,
      observation: approveForm.observation.trim() || undefined,
    });
    activeModal.value = null;
    successMessage.value = 'Solicitação aprovada e proposta registrada (validade de 7 dias).';
  } catch (error) {
    errorMessage.value = extractApiErrorMessage(error, 'Erro ao aprovar solicitação');
  } finally {
    actionLoading.value = false;
  }
}

async function handleReject() {
  if (!detail.value || !rejectionReason.value.trim()) return;
  actionLoading.value = true;
  errorMessage.value = '';
  try {
    detail.value = await analystService.reject(detail.value.id, rejectionReason.value.trim());
    activeModal.value = null;
    rejectionReason.value = '';
    successMessage.value = 'Solicitação reprovada.';
  } catch (error) {
    errorMessage.value = extractApiErrorMessage(error, 'Erro ao reprovar solicitação');
  } finally {
    actionLoading.value = false;
  }
}

async function handleAddComment() {
  if (!detail.value || !commentText.value.trim()) return;
  actionLoading.value = true;
  errorMessage.value = '';
  try {
    detail.value = await creditService.addComment(detail.value.id, commentText.value.trim());
    commentText.value = '';
  } catch (error) {
    errorMessage.value = extractApiErrorMessage(error, 'Erro ao adicionar comentário');
  } finally {
    actionLoading.value = false;
  }
}

async function handleDownload(attachmentId: string, originalName: string) {
  if (!detail.value) return;
  try {
    await creditService.downloadAttachment(detail.value.id, attachmentId, originalName);
  } catch (error) {
    errorMessage.value = extractApiErrorMessage(error, 'Erro ao baixar anexo');
  }
}
</script>

<template>
  <AppLayout>
    <div class="mx-auto max-w-6xl space-y-6">
      <RouterLink
        to="/analista/solicitacoes"
        class="inline-block text-sm font-medium text-brand-600 hover:underline"
      >
        ← Voltar para fila de solicitações
      </RouterLink>

      <AlertBanner v-if="errorMessage" type="error" :message="errorMessage" />
      <AlertBanner v-if="successMessage" type="success" :message="successMessage" />

      <div v-if="loading" class="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Carregando dados da solicitação...
      </div>

      <template v-else-if="detail">
        <AlertBanner
          v-if="detail.incomeCommitmentAlert"
          type="error"
          title="Alerta de Comprometimento de Renda (> 30%)"
          :message="`Parcela estimada compromete ${formatPercent(detail.incomeCommitmentRatio)} da renda mensal informada pelo cliente.`"
        />

        <!-- Resumo + Ações do Analista -->
        <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
          <div class="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p class="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {{ MODALITY_LABELS[detail.modality] }}
              </p>
              <h1 class="mt-1 text-2xl font-bold text-slate-900">
                {{ formatCentsToBrl(detail.requestedAmountCents) }} em {{ detail.installments }}x
              </h1>
              <p class="mt-1 text-sm text-slate-600">
                Cliente: <strong>{{ detail.client.name }}</strong> ({{ detail.client.cpf }})
              </p>
              <p class="mt-1 text-sm text-slate-600">Finalidade: {{ detail.purpose }}</p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <StatusBadge :status="detail.status" />
              <RiskBadge :risk-level="detail.riskLevel" />
            </div>
          </div>

          <dl class="grid grid-cols-2 gap-4 border-y border-slate-100 py-4 text-sm sm:grid-cols-4">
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
              <dt class="text-xs text-slate-500">Analista responsável</dt>
              <dd class="font-semibold text-slate-900">
                {{ detail.analyst?.name ?? 'Não atribuído' }}
              </dd>
            </div>
          </dl>

          <!-- Barra de ações respeitando a máquina de estados -->
          <div class="flex flex-wrap items-center justify-between gap-4">
            <div class="flex flex-wrap items-center gap-2">
              <span class="text-xs font-semibold text-slate-600">Classificar Risco:</span>
              <button
                v-for="r in (['BAIXO', 'MEDIO', 'ALTO'] as RiskLevel[])"
                :key="r"
                type="button"
                :disabled="isFinalState || actionLoading"
                class="rounded-lg border px-3 py-1.5 text-xs font-semibold transition disabled:opacity-50"
                :class="
                  detail.riskLevel === r
                    ? 'border-brand-600 bg-brand-50 text-brand-700'
                    : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                "
                @click="handleClassifyRisk(r)"
              >
                {{ r }}
              </button>
            </div>

            <div class="flex flex-wrap gap-2">
              <button
                type="button"
                :disabled="!canAssign || actionLoading"
                class="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
                @click="handleAssign"
              >
                Assumir Análise
              </button>
              <button
                type="button"
                :disabled="!canDecideOrRequestDocs || actionLoading"
                class="rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-600 disabled:opacity-40"
                @click="activeModal = 'docs'"
              >
                Solicitar Documentação
              </button>
              <button
                type="button"
                :disabled="!canDecideOrRequestDocs || actionLoading"
                class="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-40"
                @click="activeModal = 'approve'"
              >
                Aprovar e Registrar Proposta
              </button>
              <button
                type="button"
                :disabled="!canDecideOrRequestDocs || actionLoading"
                class="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-40"
                @click="activeModal = 'reject'"
              >
                Reprovar
              </button>
            </div>
          </div>
        </div>

        <div class="grid gap-6 lg:grid-cols-2">
          <!-- Anexos e Comentários -->
          <div class="space-y-6">
            <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 class="text-base font-bold text-slate-900">Documentos Anexados</h2>
              <p v-if="detail.attachments.length === 0" class="mt-2 text-sm text-slate-500">
                Nenhum anexo enviado pelo cliente.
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

              <form class="mt-4 space-y-2" @submit.prevent="handleAddComment">
                <textarea
                  v-model="commentText"
                  rows="2"
                  required
                  placeholder="Adicionar comentário técnico..."
                  class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  :disabled="actionLoading"
                  class="rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
                >
                  Enviar Comentário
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

      <!-- Modal Solicitar Documentação -->
      <div
        v-if="activeModal === 'docs'"
        class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      >
        <div class="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
          <h3 class="text-lg font-bold text-slate-900">Solicitar Documentação Complementar</h3>
          <textarea
            v-model="docsObservation"
            rows="3"
            required
            placeholder="Descreva quais documentos o cliente precisa enviar..."
            class="mt-4 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div class="mt-4 flex justify-end gap-2">
            <button
              type="button"
              class="rounded-lg border border-slate-300 px-4 py-2 text-sm"
              @click="activeModal = null"
            >
              Cancelar
            </button>
            <button
              type="button"
              :disabled="!docsObservation.trim() || actionLoading"
              class="rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              @click="handleRequestDocuments"
            >
              Confirmar
            </button>
          </div>
        </div>
      </div>

      <!-- Modal Aprovar e Registrar Proposta -->
      <div
        v-if="activeModal === 'approve'"
        class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      >
        <div class="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4">
          <h3 class="text-lg font-bold text-slate-900">Aprovar e Registrar Proposta</h3>

          <CurrencyInput
            id="approve-amount"
            v-model="approveForm.approvedAmountCents"
            label="Valor aprovado"
          />

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="mb-1 block text-xs font-medium text-slate-700">Taxa mensal (%)</label>
              <input
                v-model.number="approveForm.monthlyInterestPercent"
                type="number"
                step="0.01"
                min="0"
                max="100"
                class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label class="mb-1 block text-xs font-medium text-slate-700">Parcelas</label>
              <input
                v-model.number="approveForm.installments"
                type="number"
                min="1"
                max="360"
                class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div class="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900 border border-emerald-200">
            Prévia Tabela Price: <strong>{{ approveForm.installments }}x de {{ formatCentsToBrl(previewInstallmentCents) }}</strong>
          </div>

          <div>
            <label class="mb-1 block text-xs font-medium text-slate-700">Observação (opcional)</label>
            <textarea
              v-model="approveForm.observation"
              rows="2"
              class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div class="flex justify-end gap-2">
            <button
              type="button"
              class="rounded-lg border border-slate-300 px-4 py-2 text-sm"
              @click="activeModal = null"
            >
              Cancelar
            </button>
            <button
              type="button"
              :disabled="actionLoading || approveForm.approvedAmountCents <= 0"
              class="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              @click="handleApprove"
            >
              Aprovar Proposta
            </button>
          </div>
        </div>
      </div>

      <!-- Modal Reprovar -->
      <div
        v-if="activeModal === 'reject'"
        class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      >
        <div class="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
          <h3 class="text-lg font-bold text-slate-900">Reprovar Solicitação</h3>
          <p class="mt-1 text-sm text-slate-600">
            Informe o motivo da reprovação (obrigatório para auditoria).
          </p>
          <textarea
            v-model="rejectionReason"
            rows="3"
            required
            placeholder="Motivo da reprovação..."
            class="mt-4 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div class="mt-4 flex justify-end gap-2">
            <button
              type="button"
              class="rounded-lg border border-slate-300 px-4 py-2 text-sm"
              @click="activeModal = null"
            >
              Cancelar
            </button>
            <button
              type="button"
              :disabled="!rejectionReason.trim() || actionLoading"
              class="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              @click="handleReject"
            >
              Confirmar Reprovação
            </button>
          </div>
        </div>
      </div>
    </div>
  </AppLayout>
</template>
