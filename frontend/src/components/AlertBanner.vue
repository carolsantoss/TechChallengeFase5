<script setup lang="ts">
import { computed } from 'vue';

const props = withDefaults(
  defineProps<{
    type?: 'error' | 'warning' | 'success' | 'info';
    title?: string;
    message: string;
  }>(),
  {
    type: 'info',
    title: undefined,
  },
);

const containerClasses = computed(() => {
  switch (props.type) {
    case 'error':
      return 'border-rose-200 bg-rose-50 text-rose-900';
    case 'warning':
      return 'border-amber-200 bg-amber-50 text-amber-900';
    case 'success':
      return 'border-emerald-200 bg-emerald-50 text-emerald-900';
    default:
      return 'border-sky-200 bg-sky-50 text-sky-900';
  }
});
</script>

<template>
  <div class="rounded-lg border px-4 py-3 text-sm" :class="containerClasses" role="alert">
    <p v-if="title" class="font-semibold">{{ title }}</p>
    <p>{{ message }}</p>
  </div>
</template>
