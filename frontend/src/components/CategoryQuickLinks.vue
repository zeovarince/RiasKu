<script setup>
import AppIcon from '@/components/AppIcon.vue'

defineProps({
  categories: { type: Array, default: () => [] },
})

function mapIconName(icon) {
  switch (icon) {
    case 'lip':
    case 'eye':
    case 'heart':
    case 'brush':
    case 'crown':
    case 'ring':
      return icon
    default:
      return 'sparkles'
  }
}
</script>

<template>
  <section class="category-section" aria-label="Kategori produk">
    <div class="page-container">
      <div class="category-scroll">
        <RouterLink
          v-for="category in categories"
          :key="category.slug"
          :to="{ name: 'products', query: { category: category.slug } }"
          class="category-chip"
        >
          <span class="category-chip-icon" aria-hidden="true">
            <AppIcon :name="mapIconName(category.icon)" :size="18" />
          </span>
          <span>{{ category.name }}</span>
        </RouterLink>
      </div>
    </div>
  </section>
</template>

<style scoped>
.category-section {
  padding: var(--s-4) 0;
  border-top: 1px solid var(--c-border);
  border-bottom: 1px solid var(--c-border);
  background: var(--c-surface);
}

.category-scroll {
  display: flex;
  align-items: center;
  gap: var(--s-2);
  overflow-x: auto;
  scrollbar-width: none;
  padding: 2px 0;
}

.category-scroll::-webkit-scrollbar {
  display: none;
}

@media (min-width: 1024px) {
  .category-scroll {
    flex-wrap: wrap;
    justify-content: center;
    gap: var(--s-3);
  }
}

.category-chip {
  min-height: var(--tap);
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: var(--s-2);
  padding: 6px var(--s-4) 6px 8px;
  border: 1px solid var(--c-border);
  border-radius: var(--r-pill);
  background: var(--c-bg);
  color: var(--c-text);
  font-size: var(--fs-13);
  font-weight: 600;
  white-space: nowrap;
  transition:
    background-color var(--dur-1) var(--ease),
    border-color var(--dur-1) var(--ease),
    color var(--dur-1) var(--ease);
}

.category-chip:hover {
  background: var(--c-primary-soft);
  border-color: var(--c-primary);
  color: var(--c-primary);
}

.category-chip-icon {
  width: 30px;
  height: 30px;
  border-radius: var(--r-pill);
  background: var(--c-surface);
  color: var(--c-primary);
  display: grid;
  place-items: center;
}
</style>
