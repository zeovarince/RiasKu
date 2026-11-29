<script setup>
import AppIcon from '@/components/AppIcon.vue'

defineProps({
  icon: { type: String, default: 'bag' },
  title: { type: String, default: 'Belum ada data' },
  description: { type: String, default: '' },
  actionLabel: { type: String, default: '' },
  actionTo: { type: [String, Object], default: '' },
})

const emit = defineEmits(['action'])
</script>

<template>
  <div class="empty-card">
    <div class="empty-icon-circle" aria-hidden="true">
      <AppIcon :name="icon" :size="28" />
    </div>
    <h2 class="empty-title">{{ title }}</h2>
    <p v-if="description" class="empty-desc">{{ description }}</p>
    <div v-if="actionLabel || $slots.action" class="empty-actions">
      <slot name="action">
        <RouterLink v-if="actionTo" :to="actionTo" class="button button-primary">
          {{ actionLabel }}
        </RouterLink>
        <button v-else type="button" class="button button-primary" @click="emit('action')">
          {{ actionLabel }}
        </button>
      </slot>
    </div>
  </div>
</template>

<style scoped>
.empty-card {
  padding: var(--s-10) var(--s-5);
  border: 1px dashed var(--c-border);
  border-radius: var(--r-lg);
  background: var(--c-surface);
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: var(--s-3);
}

.empty-icon-circle {
  width: 60px;
  height: 60px;
  border-radius: var(--r-pill);
  background: var(--c-primary-soft);
  color: var(--c-primary);
  display: grid;
  place-items: center;
}

.empty-title {
  margin: 0;
  font-family: var(--font-display);
  font-size: var(--fs-20);
  font-weight: 600;
  color: var(--c-text);
}

.empty-desc {
  margin: 0;
  max-width: 44ch;
  font-size: var(--fs-14);
  color: var(--c-text-2);
  line-height: var(--lh-normal);
}

.empty-actions {
  margin-top: var(--s-2);
}
</style>

