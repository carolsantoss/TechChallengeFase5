<script setup lang="ts">
import { computed } from 'vue';
import { STATUS_LABELS, type CreditStatus } from '@/types/credit';

const props = defineProps<{
  status: CreditStatus;
}>();

const badgeClasses = computed(() => {
  switch (props.status) {
    case 'SOLICITADA':
      return 'bg-sky-100 text-sky-800 border-sky-200';
    case 'EM_ANALISE':
      return 'bg-indigo-100 text-indigo-800 border-indigo-200';
    case 'PENDENTE_DOCUMENTACAO':
      return 'bg-amber-100 text-amber-800 border-amber-200';
    case 'APROVADA':
      return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    case 'CONTRATADA':
      return 'bg-green-700 text-white border-green-800';
    case 'REPROVADA':
      return 'bg-rose-100 text-rose-800 border-rose-200';
    case 'CANCELADA':
      return 'bg-slate-200 text-slate-700 border-slate-300';
  }
});
</script>

<template>
  <span
    class="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold"
    :class="badgeClasses"
  >
    {{ STATUS_LABELS[status] }}
  </span>
</template>
