<script setup>
import AppIcon from '@/components/AppIcon.vue'
import { useUiStore } from '@/stores/ui'

const ui = useUiStore()
</script>

<template>
  <Transition name="toast-slide">
    <div v-if="ui.swUpdateAvailable" class="pwa-update-toast" role="status" aria-live="polite">
      <span>Versi baru tersedia</span>
      <button type="button" class="button button-primary button-sm" @click="ui.applySwUpdate()">
        <AppIcon name="refresh" :size="16" />
        <span>Muat ulang</span>
      </button>
    </div>
  </Transition>
</template>

<style scoped>
.pwa-update-toast {
  position: fixed;
  left: 50%;
  bottom: calc(var(--tabbar-h) + env(safe-area-inset-bottom, 0px) + var(--s-4));
  transform: translateX(-50%);
  z-index: 1280;
  display: flex;
  align-items: center;
  gap: var(--s-3);
  padding: var(--s-2) var(--s-2) var(--s-2) var(--s-4);
  border: 1px solid var(--c-border);
  border-radius: var(--r-pill);
  background: var(--c-surface);
  color: var(--c-text);
  box-shadow: var(--shadow-2);
  font-size: var(--fs-14);
  font-weight: 600;
  white-space: nowrap;
}

@media (min-width: 1024px) {
  .pwa-update-toast {
    bottom: var(--s-6);
  }
}

.toast-slide-enter-active,
.toast-slide-leave-active {
  transition: opacity var(--dur-2) var(--ease), transform var(--dur-2) var(--ease);
}

.toast-slide-enter-from,
.toast-slide-leave-to {
  opacity: 0;
  transform: translate(-50%, 16px);
}
</style>

