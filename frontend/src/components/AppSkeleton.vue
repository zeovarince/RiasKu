<script setup>
defineProps({
  variant: {
    type: String,
    default: 'card-grid',
  },
  count: {
    type: Number,
    default: 4,
  },
})
</script>

<template>
  <div v-if="variant === 'card-grid'" class="product-grid" role="status" aria-label="Memuat produk">
    <div v-for="n in count" :key="n" class="skeleton-card">
      <div class="skeleton-box skeleton-thumb"></div>
      <div class="skeleton-box skeleton-line"></div>
      <div class="skeleton-box skeleton-line short"></div>
      <div class="skeleton-box skeleton-price"></div>
      <div class="skeleton-box skeleton-btn"></div>
    </div>
  </div>

  <div v-else-if="variant === 'detail'" class="skeleton-detail" role="status" aria-label="Memuat detail produk">
    <div class="skeleton-box skeleton-detail-img"></div>
    <div class="skeleton-detail-copy">
      <div class="skeleton-box skeleton-line short"></div>
      <div class="skeleton-box skeleton-title"></div>
      <div class="skeleton-box skeleton-price"></div>
      <div class="skeleton-box skeleton-line"></div>
      <div class="skeleton-box skeleton-line"></div>
      <div class="skeleton-box skeleton-chips"></div>
      <div class="skeleton-box skeleton-btn"></div>
    </div>
  </div>

  <div v-else-if="variant === 'metric-row'" class="skeleton-metrics" role="status" aria-label="Memuat ringkasan">
    <div v-for="n in count" :key="n" class="skeleton-metric-card">
      <div class="skeleton-box skeleton-line short"></div>
      <div class="skeleton-box skeleton-title"></div>
      <div class="skeleton-box skeleton-line"></div>
    </div>
  </div>

  <div v-else-if="variant === 'list' || variant === 'table'" class="skeleton-list" role="status" aria-label="Memuat data">
    <div v-for="n in count" :key="n" class="skeleton-list-row">
      <div class="skeleton-box skeleton-line"></div>
      <div class="skeleton-box skeleton-line short"></div>
    </div>
  </div>

  <div v-else class="skeleton-list" role="status" aria-label="Memuat">
    <div v-for="n in count" :key="n" class="skeleton-box skeleton-line"></div>
  </div>
</template>

<style scoped>
.skeleton-box {
  border-radius: var(--r-sm);
  background: linear-gradient(90deg, var(--c-surface-2) 25%, #f5e6e8 50%, var(--c-surface-2) 75%);
  background-size: 200% 100%;
  animation: riasku-shimmer 1.4s ease-in-out infinite;
}

@media (prefers-reduced-motion: reduce) {
  .skeleton-box {
    animation: none;
    background: var(--c-surface-2);
  }
}

@keyframes riasku-shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}

.skeleton-card {
  padding: var(--s-3);
  border: 1px solid var(--c-border);
  border-radius: var(--r-md);
  background: var(--c-surface);
  display: flex;
  flex-direction: column;
  gap: var(--s-2);
}

.skeleton-thumb {
  width: 100%;
  aspect-ratio: 1 / 1;
  border-radius: var(--r-sm);
}

.skeleton-line {
  height: 16px;
  width: 100%;
}

.skeleton-line.short {
  width: 62%;
}

.skeleton-title {
  height: 28px;
  width: 82%;
}

.skeleton-price {
  height: 20px;
  width: 45%;
}

.skeleton-btn {
  height: var(--tap);
  width: 100%;
  border-radius: var(--r-pill);
  margin-top: var(--s-1);
}

.skeleton-detail {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--s-6);
}

@media (min-width: 1024px) {
  .skeleton-detail {
    grid-template-columns: 7fr 5fr;
    gap: var(--s-10);
  }
}

.skeleton-detail-img {
  width: 100%;
  aspect-ratio: 4 / 5;
  border-radius: var(--r-lg);
}

.skeleton-detail-copy {
  display: flex;
  flex-direction: column;
  gap: var(--s-3);
}

.skeleton-chips {
  height: 44px;
  width: 100%;
}

.skeleton-metrics {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--s-3);
}

@media (min-width: 1024px) {
  .skeleton-metrics {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

.skeleton-metric-card {
  padding: var(--s-4);
  border: 1px solid var(--c-border);
  border-radius: var(--r-md);
  background: var(--c-surface);
  display: flex;
  flex-direction: column;
  gap: var(--s-2);
}

.skeleton-list {
  display: flex;
  flex-direction: column;
  gap: var(--s-3);
}

.skeleton-list-row {
  padding: var(--s-3) var(--s-4);
  border: 1px solid var(--c-border);
  border-radius: var(--r-md);
  background: var(--c-surface);
  display: flex;
  flex-direction: column;
  gap: var(--s-2);
}
</style>

