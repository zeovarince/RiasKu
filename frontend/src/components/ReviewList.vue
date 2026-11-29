<script setup>
import { computed } from 'vue'
import RatingStars from '@/components/RatingStars.vue'

const props = defineProps({
  reviews: {
    type: Array,
    default: () => [],
  },
  loading: {
    type: Boolean,
    default: false,
  },
})

const averageRating = computed(() => {
  if (!props.reviews.length) return 0
  const total = props.reviews.reduce((sum, item) => sum + Number(item.rating || 0), 0)
  return Number((total / props.reviews.length).toFixed(1))
})

function formatDate(dateString) {
  if (!dateString) return ''
  const date = new Date(dateString)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date)
}
</script>

<template>
  <div class="review-list-wrapper">
    <div class="review-summary">
      <div class="summary-score tabular-nums">{{ averageRating || '0.0' }}</div>
      <div class="summary-meta">
        <RatingStars :model-value="averageRating" size="1.15rem" />
        <p>{{ reviews.length }} ulasan pembeli</p>
      </div>
    </div>

    <p v-if="loading" class="review-state">Memuat ulasan…</p>
    <p v-else-if="!reviews.length" class="review-state">
      Belum ada ulasan untuk produk ini. Jadilah yang pertama memberi ulasan!
    </p>

    <ul v-else class="review-items">
      <li v-for="review in reviews" :key="review.id" class="review-card">
        <div class="review-card-header">
          <strong>{{ review.user_name || 'Pembeli RiasKu' }}</strong>
          <span class="review-date">{{ formatDate(review.created_at) }}</span>
        </div>
        <RatingStars :model-value="Number(review.rating)" size="0.95rem" />
        <p class="review-comment">{{ review.comment }}</p>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.review-list-wrapper {
  display: flex;
  flex-direction: column;
  gap: var(--s-4);
}

.review-summary {
  display: flex;
  align-items: center;
  gap: var(--s-4);
  padding: var(--s-4);
  background: var(--c-surface-2);
  border: 1px solid var(--c-border);
  border-radius: var(--r-lg);
}

.summary-score {
  font-family: var(--font-display);
  font-size: var(--fs-32);
  font-weight: 700;
  line-height: 1;
  color: var(--c-text);
}

.summary-meta p {
  margin: 4px 0 0;
  font-size: var(--fs-14);
  color: var(--c-text-2);
}

.review-state {
  color: var(--c-text-2);
  font-size: var(--fs-14);
  margin: 0;
}

.review-items {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: var(--s-3);
}

.review-card {
  border: 1px solid var(--c-border);
  border-radius: var(--r-lg);
  padding: var(--s-4);
  background: var(--c-surface);
}

.review-card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--s-2);
  margin-bottom: 6px;
}

.review-card-header strong {
  font-size: var(--fs-16);
  color: var(--c-text);
}

.review-date {
  font-size: var(--fs-13);
  color: var(--c-text-2);
}

.review-comment {
  margin: var(--s-2) 0 0;
  font-size: var(--fs-14);
  color: var(--c-text);
  line-height: var(--lh-normal);
}
</style>