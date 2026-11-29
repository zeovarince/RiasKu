<script setup>
import { onBeforeUnmount, watch } from 'vue'
import AppIcon from '@/components/AppIcon.vue'

const props = defineProps({
  open: { type: Boolean, default: false },
  title: { type: String, default: '' },
  ariaLabel: { type: String, default: 'Panel bawah' },
})

const emit = defineEmits(['close'])

function onKeydown(event) {
  if (event.key === 'Escape' && props.open) {
    emit('close')
  }
}

watch(
  () => props.open,
  (isOpen) => {
    if (typeof document === 'undefined') return
    document.body.style.overflow = isOpen ? 'hidden' : ''
    if (isOpen) {
      window.addEventListener('keydown', onKeydown)
    } else {
      window.removeEventListener('keydown', onKeydown)
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  if (typeof document !== 'undefined') {
    document.body.style.overflow = ''
  }
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <Teleport to="body">
    <Transition name="sheet-fade">
      <div v-if="open" class="sheet-backdrop" @click.self="emit('close')">
        <section
          class="bottom-sheet"
          role="dialog"
          aria-modal="true"
          :aria-label="title || ariaLabel"
        >
          <div class="sheet-handle" aria-hidden="true"><span></span></div>
          <header class="sheet-header">
            <h2 v-if="title" class="sheet-title">{{ title }}</h2>
            <button
              type="button"
              class="sheet-close-btn"
              aria-label="Tutup"
              @click="emit('close')"
            >
              <AppIcon name="x" :size="20" />
            </button>
          </header>
          <div class="sheet-body">
            <slot />
          </div>
          <footer v-if="$slots.footer" class="sheet-footer">
            <slot name="footer" />
          </footer>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.sheet-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1250;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  background: rgb(63 38 48 / 0.5);
  backdrop-filter: blur(3px);
  -webkit-backdrop-filter: blur(3px);
  overscroll-behavior: contain;
}

.bottom-sheet {
  width: 100%;
  max-width: 560px;
  max-height: min(86dvh, 680px);
  display: flex;
  flex-direction: column;
  border-radius: var(--r-xl) var(--r-xl) 0 0;
  background: var(--c-surface);
  color: var(--c-text);
  box-shadow: var(--shadow-2);
  padding-bottom: env(safe-area-inset-bottom, 0px);
  overscroll-behavior: contain;
}

@media (min-width: 768px) {
  .sheet-backdrop {
    align-items: center;
    padding: var(--s-4);
  }
  .bottom-sheet {
    border-radius: var(--r-lg);
    padding-bottom: 0;
  }
}

.sheet-handle {
  display: flex;
  justify-content: center;
  padding-top: var(--s-2);
}

.sheet-handle span {
  width: 36px;
  height: 4px;
  border-radius: var(--r-pill);
  background: var(--c-border);
}

@media (min-width: 768px) {
  .sheet-handle {
    display: none;
  }
}

.sheet-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--s-3);
  padding: var(--s-3) var(--s-4) var(--s-3) var(--s-5);
  border-bottom: 1px solid var(--c-border);
}

.sheet-title {
  margin: 0;
  font-family: var(--font-display);
  font-size: var(--fs-20);
  font-weight: 600;
  color: var(--c-text);
}

.sheet-close-btn {
  width: var(--tap);
  height: var(--tap);
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--c-border);
  border-radius: var(--r-pill);
  background: var(--c-surface);
  color: var(--c-text);
}

.sheet-close-btn:hover {
  background: var(--c-surface-2);
}

.sheet-body {
  flex: 1 1 auto;
  overflow-y: auto;
  padding: var(--s-4) var(--s-5);
  overscroll-behavior: contain;
}

.sheet-footer {
  padding: var(--s-3) var(--s-5) var(--s-4);
  border-top: 1px solid var(--c-border);
  display: flex;
  gap: var(--s-3);
  background: var(--c-bg);
}

.sheet-fade-enter-active,
.sheet-fade-leave-active {
  transition: opacity var(--dur-2) var(--ease);
}

.sheet-fade-enter-active .bottom-sheet,
.sheet-fade-leave-active .bottom-sheet {
  transition: transform var(--dur-2) var(--ease), opacity var(--dur-2) var(--ease);
}

.sheet-fade-enter-from,
.sheet-fade-leave-to {
  opacity: 0;
}

.sheet-fade-enter-from .bottom-sheet,
.sheet-fade-leave-to .bottom-sheet {
  transform: translateY(24px);
  opacity: 0;
}
</style>

