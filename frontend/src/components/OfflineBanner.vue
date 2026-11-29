<script setup>
import AppIcon from '@/components/AppIcon.vue'
import { useUiStore } from '@/stores/ui'

const ui = useUiStore()
</script>

<template>
  <div v-if="ui.isOffline" class="offline-banner" role="status" aria-live="polite">
    <AppIcon name="wifi-off" :size="18" />
    <span>Kamu sedang offline. Menampilkan data tersimpan yang tersedia.</span>
  </div>
</template>

<style scoped>
.offline-banner {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--s-2);
  padding: var(--s-2) var(--s-4);
  background: var(--c-warning-soft);
  color: var(--c-warning);
  border-bottom: 1px solid #efd8b0;
  font-size: var(--fs-13);
  font-weight: 600;
  text-align: center;
}
</style>

