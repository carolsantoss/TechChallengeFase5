<script setup lang="ts">
import { computed } from 'vue';
import { formatCentsToBrl, parseBrlToCents } from '@/utils/formatters';

const props = withDefaults(
  defineProps<{
    modelValue: number;
    label?: string;
    id?: string;
    placeholder?: string;
    disabled?: boolean;
    required?: boolean;
  }>(),
  {
    label: undefined,
    id: undefined,
    placeholder: 'R$ 0,00',
    disabled: false,
    required: false,
  },
);

const emit = defineEmits<{
  'update:modelValue': [value: number];
}>();

const displayValue = computed(() => formatCentsToBrl(props.modelValue));

function handleInput(event: Event) {
  const target = event.target as HTMLInputElement;
  const cents = parseBrlToCents(target.value);
  emit('update:modelValue', cents);
}
</script>

<template>
  <div>
    <label v-if="label" :for="id" class="mb-1 block text-sm font-medium text-slate-700">
      {{ label }}
    </label>
    <input
      :id="id"
      type="text"
      inputmode="numeric"
      :value="displayValue"
      :placeholder="placeholder"
      :disabled="disabled"
      :required="required"
      class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 disabled:bg-slate-100"
      @input="handleInput"
    />
  </div>
</template>
