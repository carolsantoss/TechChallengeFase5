<script setup lang="ts">
import { computed } from 'vue';
import { RISK_LABELS, type RiskLevel } from '@/types/credit';

const props = defineProps<{
  riskLevel: RiskLevel | null | undefined;
}>();

const badgeClasses = computed(() => {
  switch (props.riskLevel) {
    case 'BAIXO':
      return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    case 'MEDIO':
      return 'bg-amber-100 text-amber-800 border-amber-200';
    case 'ALTO':
      return 'bg-rose-100 text-rose-800 border-rose-200';
    default:
      return 'bg-slate-100 text-slate-600 border-slate-200';
  }
});
</script>

<template>
  <span
    class="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold"
    :class="badgeClasses"
  >
    {{ riskLevel ? RISK_LABELS[riskLevel] : 'Não classificado' }}
  </span>
</template>
