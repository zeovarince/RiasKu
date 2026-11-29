<script setup>
import AppIcon from '@/components/AppIcon.vue'

defineProps({
  title: { type: String, default: 'Belum dapat memuat halaman' },
  message: { type: String, default: 'Periksa koneksi internet Anda lalu coba muat ulang.' },
  retryLabel: { type: String, default: 'Coba lagi' },
})

const emit = defineEmits(['retry'])
</script>

<template>
  <div class="error-card" role="alert">
    <div class="error-icon-circle" aria-hidden="true">
      <AppIcon name="alert-circle" :size="26" />
    </div>
    <h2 class="error-title">{{ title }}</h2>
    <p class="error-desc">{{ message }}</p>
    <div class="error-actions">
      <slot name="action">
        <button type="button" class="button button-outline" @click="emit('retry')">
          <AppIcon name="refresh" :size="17" />
          <span>{{ retryLabel }}</span>
        </button>
      </slot>
    </div>
  </div>
</template>

<style scoped>
.error-card {
  padding: var(--s-8) var(--s-5);
  border: 1px solid #ebc3c8;
  border-radius: var(--r-lg);
  background: var(--c-surface);
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: var(--s-3);
}

.error-icon-circle {
  width: 56px;
  height: 56px;
  border-radius: var(--r-pill);
  background: var(--c-danger-soft);
  color: var(--c-danger);
  display: grid;
  place-items: center;
}

.error-title {
  margin: 0;
  font-family: var(--font-display);
  font-size: var(--fs-20);
  font-weight: 600;
  color: var(--c-text);
}

.error-desc {
  margin: 0;
  max-width: 46ch;
  font-size: var(--fs-14);
  color: var(--c-text-2);
  line-height: var(--lh-normal);
}

.error-actions {
  margin-top: var(--s-1);
}
</style>

