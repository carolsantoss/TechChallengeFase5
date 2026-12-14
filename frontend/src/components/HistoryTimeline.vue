<script setup lang="ts">
import { STATUS_LABELS, type StatusHistoryItem } from '@/types/credit';
import { formatDateTime } from '@/utils/formatters';
import StatusBadge from './StatusBadge.vue';

defineProps<{
  history: StatusHistoryItem[];
}>();
</script>

<template>
  <div class="space-y-4">
    <p v-if="history.length === 0" class="text-sm text-slate-500">
      Nenhum registro de histórico disponível.
    </p>
    <ol v-else class="relative border-l border-slate-200 pl-5 space-y-4">
      <li v-for="item in history" :key="item.id" class="relative">
        <span
          class="absolute -left-[25px] top-1.5 h-3 w-3 rounded-full border-2 border-white bg-brand-600 shadow"
        />
        <div class="rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-600">
              <span v-if="item.previousStatus">
                {{ STATUS_LABELS[item.previousStatus] }}
              </span>
              <span v-else class="text-slate-400">Início</span>
              <span aria-hidden="true">→</span>
              <StatusBadge :status="item.newStatus" />
            </div>
            <time class="text-xs text-slate-500">{{ formatDateTime(item.changedAt) }}</time>
          </div>
          <p class="mt-2 text-xs text-slate-600">
            Responsável: <span class="font-semibold text-slate-800">{{ item.changedByLabel }}</span>
          </p>
          <p v-if="item.observation" class="mt-1 text-sm text-slate-700">
            {{ item.observation }}
          </p>
        </div>
      </li>
    </ol>
  </div>
</template>
