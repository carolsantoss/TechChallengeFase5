<script setup lang="ts">
import { ref } from 'vue';

const props = withDefaults(
  defineProps<{
    label?: string;
    accept?: string;
    maxSizeMb?: number;
    disabled?: boolean;
  }>(),
  {
    label: 'Selecionar arquivo (PDF, JPG ou PNG, máx 5MB)',
    accept: '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png',
    maxSizeMb: 5,
    disabled: false,
  },
);

const emit = defineEmits<{
  'file-selected': [file: File | null];
  error: [message: string];
}>();

const selectedFileName = ref<string | null>(null);

function onChange(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0] ?? null;

  if (!file) {
    selectedFileName.value = null;
    emit('file-selected', null);
    return;
  }

  const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png'];
  if (!allowedTypes.includes(file.type)) {
    input.value = '';
    selectedFileName.value = null;
    emit('error', 'Formato inválido. Envie apenas PDF, JPG ou PNG.');
    return;
  }

  if (file.size > props.maxSizeMb * 1024 * 1024) {
    input.value = '';
    selectedFileName.value = null;
    emit('error', `Arquivo excede o limite de ${props.maxSizeMb}MB.`);
    return;
  }

  selectedFileName.value = `${file.name} (${(file.size / 1024).toFixed(1)} KB)`;
  emit('file-selected', file);
}
</script>

<template>
  <div>
    <label class="mb-1 block text-sm font-medium text-slate-700">{{ label }}</label>
    <input
      type="file"
      :accept="accept"
      :disabled="disabled"
      class="block w-full cursor-pointer rounded-lg border border-slate-300 bg-white text-sm text-slate-700 file:mr-3 file:cursor-pointer file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-brand-700 hover:file:bg-brand-100 disabled:opacity-60"
      @change="onChange"
    />
    <p v-if="selectedFileName" class="mt-1 text-xs text-slate-600">
      Selecionado: {{ selectedFileName }}
    </p>
  </div>
</template>
