<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import ProductImage from '@/components/ProductImage.vue'
import { useCartStore } from '@/stores/cart'
import { getProductAlt } from '@/utils/productImage'

const props = defineProps({ product: { type: Object, required: true } })
const cart = useCartStore()
const justAdded = ref(false)
let addedTimer = null

const variants = computed(() => (Array.isArray(props.product.variants) ? props.product.variants : []))

const defaultVariant = computed(() => {
  return variants.value.find((v) => Number(v.stock ?? 0) > 0) || variants.value[0] || null
})

const stockCount = computed(() => Number(props.product.stock ?? props.product.total_stock ?? 0))

const isPreorderProduct = computed(() => {
  if (props.product.stock_label === 'Pre-Order') return true
  if (props.product.stock_label === 'Tersedia' || props.product.stock_label === 'Stok Habis') return false
  return stockCount.value <= 0 && Boolean(props.product.is_preorder)
})

const canQuickAdd = computed(() => {
  if (stockCount.value > 0) return true
  return isPreorderProduct.value
})

const stockBadgeText = computed(() => {
  if (stockCount.value > 0) {
    return stockCount.value <= 3 ? `Sisa ${stockCount.value}` : 'Tersedia'
  }
  if (isPreorderProduct.value) {
    return props.product.preorder_estimate_days
      ? `Pre-Order · ${props.product.preorder_estimate_days} hari`
      : 'Pre-Order'
  }
  return 'Stok Habis'
})

const stockPillClass = computed(() => {
  if (stockCount.value > 0) return 'pill-ready'
  if (isPreorderProduct.value) return 'pill-preorder'
  return 'pill-empty'
})

const quickAddLabel = computed(() => {
  if (justAdded.value) return 'Ditambahkan'
  if (stockCount.value > 0) return 'Keranjang'
  if (isPreorderProduct.value) return 'Pre-Order'
  return 'Stok Habis'
})

const bestSellerBadge = computed(() => {
  const rank = Number(props.product.bestSellerRank ?? props.product.best_seller_rank ?? 0)
  const score = Number(props.product.bestSellerScore ?? props.product.best_seller_score ?? 0)
  const flagged = props.product.isBestSeller ?? props.product.is_best_seller ?? score > 0

  if (rank > 0) return rank <= 3 ? `Terlaris #${rank}` : 'Terlaris'
  return flagged ? 'Terlaris' : null
})

const imagePosition = computed(() => {
  const src = String(props.product.image_url || props.product.image || '')
  return src.includes('paket-rias') ? 'center 20%' : 'center'
})

function addProduct() {
  if (!canQuickAdd.value) return
  const added = cart.addItem(props.product, 1, defaultVariant.value)
  if (added) {
    justAdded.value = true
    if (addedTimer) clearTimeout(addedTimer)
    addedTimer = setTimeout(() => { justAdded.value = false }, 1400)
  }
}

onBeforeUnmount(() => {
  if (addedTimer) clearTimeout(addedTimer)
})
</script>

<template>
  <article class="product-card">
    <RouterLink :to="`/products/${product.id}`" class="product-card-link">
      <div class="product-visual">
        <ProductImage
          :src="product.image_url || product.image || ''"
          :alt="getProductAlt(product)"
          :fallback-art="product.art || 'cushion'"
          width="320"
          height="320"
          loading="lazy"
          :object-position="imagePosition"
          class="product-card-media"
        />
        <span class="stock-pill card-stock-badge" :class="stockPillClass">{{ stockBadgeText }}</span>
        <span v-if="bestSellerBadge" class="card-bestseller-badge">{{ bestSellerBadge }}</span>
      </div>

      <div class="product-card-body">
        <h3 class="product-name">{{ product.name }}</h3>

        <div class="product-meta-row">
          <span v-if="product.rating" class="rating-inline">
            <AppIcon name="star" :size="14" filled class="star-accent" />
            <strong>{{ product.rating }}</strong>
            <span>({{ product.reviewCount ?? 0 }})</span>
          </span>
          <span v-else class="rating-inline muted">Baru</span>
          <span class="meta-dot" aria-hidden="true">·</span>
          <span class="meta-cat">{{ product.categoryLabel || 'RiasKu' }}</span>
        </div>

        <div class="product-price tabular-nums">{{ product.priceLabel }}</div>
      </div>
    </RouterLink>

    <div class="product-card-footer">
      <RouterLink
        v-if="product.type === 'service'"
        to="/consultation"
        class="button button-outline card-cta-btn"
      >
        <AppIcon name="calendar" :size="16" />
        <span>Konsultasi</span>
      </RouterLink>

      <button
        v-else
        type="button"
        class="button card-cta-btn"
        :class="justAdded ? 'button-primary' : 'button-soft'"
        :disabled="!canQuickAdd"
        @click="addProduct"
      >
        <AppIcon v-if="justAdded" name="check" :size="16" />
        <AppIcon v-else-if="stockCount > 0" name="plus" :size="16" />
        <span>{{ quickAddLabel }}</span>
      </button>
    </div>
  </article>
</template>

<style scoped>
.product-card {
  min-width: 0;
  display: flex;
  flex-direction: column;
  border: 1px solid var(--c-border);
  border-radius: var(--r-md);
  background: var(--c-surface);
  box-shadow: var(--shadow-1);
  overflow: hidden;
  transition:
    transform var(--dur-2) var(--ease),
    box-shadow var(--dur-2) var(--ease),
    border-color var(--dur-2) var(--ease);
}

@media (hover: hover) and (prefers-reduced-motion: no-preference) {
  .product-card:hover {
    transform: translateY(-2px);
    border-color: #dec2c8;
    box-shadow: var(--shadow-2);
  }
}

.product-card-link {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.product-visual {
  position: relative;
  width: 100%;
  aspect-ratio: 1 / 1;
  overflow: hidden;
  background: var(--c-surface-2);
}

.card-stock-badge {
  position: absolute;
  top: var(--s-2);
  left: var(--s-2);
  z-index: 1;
  box-shadow: var(--shadow-1);
}

.card-bestseller-badge {
  position: absolute;
  top: var(--s-2);
  right: var(--s-2);
  z-index: 1;
  padding: 4px 9px;
  border-radius: var(--r-pill);
  background: var(--c-primary);
  color: var(--c-on-primary);
  font-size: var(--fs-12);
  font-weight: 700;
  line-height: 1.25;
  box-shadow: var(--shadow-1);
}

.product-card-body {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: var(--s-3);
}

.product-name {
  margin: 0;
  font-family: var(--font-body);
  font-size: 0.9375rem;
  font-weight: 600;
  line-height: 1.35;
  color: var(--c-text);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  min-height: 2.7em;
}

@media (min-width: 768px) {
  .product-name {
    font-size: var(--fs-16);
  }
}

.product-card-link:hover .product-name {
  color: var(--c-primary);
}

.product-meta-row {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: var(--fs-13);
  color: var(--c-text-2);
  min-width: 0;
}

.rating-inline {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  flex: 0 0 auto;
}

.rating-inline strong {
  color: var(--c-text);
  font-weight: 700;
}

.star-accent {
  color: #c9811b;
}

.meta-cat {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.product-price {
  margin-top: auto;
  padding-top: 2px;
  font-size: var(--fs-16);
  font-weight: 700;
  color: var(--c-primary);
}

.product-card-footer {
  padding: 0 var(--s-3) var(--s-3);
}

.card-cta-btn {
  width: 100%;
  min-height: var(--tap);
  padding: var(--s-2) var(--s-3);
  font-size: var(--fs-14);
}
</style>
