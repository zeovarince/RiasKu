<script setup>
import { computed, onBeforeUnmount, onMounted, watch } from 'vue'
import AppEmptyState from '@/components/AppEmptyState.vue'
import AppIcon from '@/components/AppIcon.vue'
import AppSkeleton from '@/components/AppSkeleton.vue'
import ProductImage from '@/components/ProductImage.vue'
import { useCartStore } from '@/stores/cart'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'
import { formatRupiah } from '@/utils/currency'

const cart = useCartStore()
const auth = useAuthStore()
const ui = useUiStore()

const isCustomer = computed(() => {
  return auth.isAuthenticated && auth.user?.account_type === 'pelanggan'
})

const hasPreorderItems = computed(() => cart.items.some((item) => Boolean(item.is_preorder_item)))
const maxPreorderDays = computed(() => {
  const days = cart.items
    .filter((item) => Boolean(item.is_preorder_item))
    .map((item) => Number(item.preorder_estimate_days || 0))
    .filter((d) => d > 0)
  return days.length ? Math.max(...days) : null
})

function syncStickyBar() {
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 1024
  ui.setStickyBottomBar(Boolean(isMobile && cart.items.length > 0))
}

watch(() => cart.items.length, syncStickyBar)

onMounted(() => {
  cart.hydrateCart()
  window.addEventListener('resize', syncStickyBar)
  syncStickyBar()
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', syncStickyBar)
  ui.setStickyBottomBar(false)
})
</script>

<template>
  <section class="page-container inner-page cart-page">
    <h1 class="page-title">Keranjang Belanja</h1>
    <p class="page-subtitle">Periksa kembali produk dan jumlah pesanan sebelum melanjutkan ke checkout.</p>

    <p v-if="cart.syncError" class="notice-message cart-banner" role="status">
      {{ cart.syncError }} Keranjang lokal tetap tersimpan di browser.
    </p>
    <AppSkeleton v-if="cart.isSyncing && !cart.items.length" variant="list" :count="2" />

    <div v-if="cart.items.length" class="cart-layout">
      <div class="cart-list">
        <article v-for="item in cart.items" :key="item.cartKey" class="cart-row">
          <RouterLink :to="`/products/${item.id}`" class="cart-product-art">
            <ProductImage
              :src="item.image_url || item.image || ''"
              :alt="item.name"
              :fallback-art="item.art || 'cushion'"
              width="84"
              height="84"
              loading="lazy"
            />
          </RouterLink>

          <div class="cart-product-info">
            <RouterLink :to="`/products/${item.id}`" class="cart-product-name">{{ item.name }}</RouterLink>
            <div class="cart-product-meta">
              <span v-if="item.variantName">Varian: {{ item.variantName }}</span>
              <span v-if="item.code || item.sku" class="tabular-nums">{{ item.code || item.sku }}</span>
            </div>
            <div class="cart-badges-row">
              <span v-if="item.is_preorder_item" class="stock-pill pill-preorder">
                Pre-Order{{ item.preorder_estimate_days ? ` · Est. ${item.preorder_estimate_days} hari` : '' }}
              </span>
              <span v-else-if="Number(item.stock ?? 0) > 0" class="stock-pill pill-ready">
                Tersedia ({{ item.stock }})
              </span>
              <span v-else class="stock-pill pill-empty">
                Stok Habis
              </span>
            </div>
            <strong class="cart-unit-price tabular-nums">{{ formatRupiah(item.price) }}</strong>
          </div>

          <div class="cart-row-controls">
            <div class="quantity-control" aria-label="Ubah jumlah">
              <button
                type="button"
                :aria-label="`Kurangi ${item.name}`"
                :disabled="item.quantity <= 1"
                @click="cart.updateQuantity(item.cartKey, item.quantity - 1)"
              >
                <AppIcon name="minus" :size="15" />
              </button>
              <span class="tabular-nums">{{ item.quantity }}</span>
              <button
                type="button"
                :aria-label="`Tambah ${item.name}`"
                :disabled="item.quantity >= (item.is_preorder_item ? 99 : (item.stock ?? 9999))"
                @click="cart.updateQuantity(item.cartKey, item.quantity + 1)"
              >
                <AppIcon name="plus" :size="15" />
              </button>
            </div>

            <div class="cart-line-total">
              <strong class="tabular-nums">{{ formatRupiah(item.price * item.quantity) }}</strong>
              <button class="text-button remove-btn" type="button" @click="cart.removeItem(item.cartKey)">
                <AppIcon name="trash" :size="15" />
                <span>Hapus</span>
              </button>
            </div>
          </div>
        </article>

        <div class="cart-list-footer">
          <RouterLink to="/products" class="text-link">
            <AppIcon name="arrow-left" :size="16" />
            <span>Lanjut belanja</span>
          </RouterLink>
          <button class="text-button danger-text-btn" type="button" @click="cart.clearCart">
            Kosongkan keranjang
          </button>
        </div>
      </div>

      <aside class="surface-card cart-summary-card">
        <h2>Ringkasan Belanja</h2>
        <div class="summary-line">
          <span>Total item</span>
          <strong class="tabular-nums">{{ cart.totalItems }} item</strong>
        </div>
        <div class="summary-line">
          <span>Subtotal produk</span>
          <strong class="tabular-nums">{{ formatRupiah(cart.subtotal) }}</strong>
        </div>
        <div class="summary-line">
          <span>Pengiriman</span>
          <span>Dihitung saat checkout</span>
        </div>
        <div class="summary-total">
          <strong>Total sementara</strong>
          <strong class="total-highlight tabular-nums">{{ formatRupiah(cart.subtotal) }}</strong>
        </div>

        <div v-if="hasPreorderItems" class="cart-alert cart-alert-warning" role="note">
          <AppIcon name="clock" :size="18" />
          <p>
            Keranjang berisi produk <strong>Pre-Order</strong>. Pesanan dikirim serentak setelah proses penyiapan{{ maxPreorderDays ? ` (maksimal ${maxPreorderDays} hari kerja)` : '' }}.
          </p>
        </div>

        <RouterLink
          v-if="isCustomer"
          to="/checkout"
          class="button button-primary cart-checkout-button"
        >
          <span>Lanjut ke Checkout &amp; COD</span>
          <AppIcon name="arrow-right" :size="17" />
        </RouterLink>
        <RouterLink
          v-else
          to="/auth/login?redirect=/checkout"
          class="button button-primary cart-checkout-button"
        >
          <AppIcon name="lock" :size="17" />
          <span>Masuk untuk Checkout</span>
        </RouterLink>

        <div v-if="!isCustomer" class="cart-alert cart-alert-info">
          <AppIcon name="lock" :size="17" />
          <p>Masuk atau daftar terlebih dahulu untuk melanjutkan ke checkout dan pembayaran COD Surabaya.</p>
        </div>
        <p v-else class="cart-cod-note">
          COD tersedia khusus wilayah Kota Surabaya. Pembayaran online (QRIS, VA, E-Wallet) tersedia untuk seluruh Indonesia.
        </p>
      </aside>

      <!-- Sticky Bottom Checkout Bar di HP (< 1024px) -->
      <div class="cart-sticky-bar">
        <div class="cart-sticky-meta">
          <span>Total sementara</span>
          <strong class="tabular-nums">{{ formatRupiah(cart.subtotal) }}</strong>
        </div>
        <RouterLink
          v-if="isCustomer"
          to="/checkout"
          class="button button-primary"
        >
          <span>Checkout ({{ cart.totalItems }})</span>
          <AppIcon name="arrow-right" :size="17" />
        </RouterLink>
        <RouterLink
          v-else
          to="/auth/login?redirect=/checkout"
          class="button button-primary"
        >
          <span>Masuk &amp; Checkout</span>
        </RouterLink>
      </div>
    </div>

    <AppEmptyState
      v-else
      icon="cart"
      title="Keranjang masih kosong"
      description="Yuk, temukan produk kosmetik favoritmu di katalog RiasKu."
      action-label="Jelajahi Katalog"
      action-to="/products"
    />
  </section>
</template>

<style scoped>
.cart-banner {
  margin-bottom: var(--s-4);
}

.cart-layout {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--s-6);
  align-items: start;
}

@media (min-width: 1024px) {
  .cart-layout {
    grid-template-columns: 8fr 4fr;
    gap: var(--s-8);
  }
}

.cart-list {
  display: flex;
  flex-direction: column;
  gap: var(--s-3);
}

.cart-row {
  display: grid;
  grid-template-columns: 80px minmax(0, 1fr);
  gap: var(--s-3);
  padding: var(--s-4);
  border: 1px solid var(--c-border);
  border-radius: var(--r-lg);
  background: var(--c-surface);
  box-shadow: var(--shadow-1);
}

@media (min-width: 768px) {
  .cart-row {
    grid-template-columns: 88px minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--s-4);
  }
}

.cart-product-art {
  width: 80px;
  height: 80px;
  border-radius: var(--r-md);
  overflow: hidden;
  background: var(--c-surface-2);
  border: 1px solid var(--c-border);
}

@media (min-width: 768px) {
  .cart-product-art {
    width: 88px;
    height: 88px;
  }
}

.cart-product-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.cart-product-name {
  font-size: var(--fs-16);
  font-weight: 700;
  color: var(--c-text);
  line-height: 1.3;
}

.cart-product-name:hover {
  color: var(--c-primary);
}

.cart-product-meta {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s-2);
  font-size: var(--fs-13);
  color: var(--c-text-2);
}

.cart-badges-row {
  margin: 2px 0;
}

.cart-unit-price {
  font-size: var(--fs-14);
  font-weight: 700;
  color: var(--c-primary);
}

.cart-row-controls {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--s-3);
  padding-top: var(--s-3);
  border-top: 1px solid var(--c-border);
}

@media (min-width: 768px) {
  .cart-row-controls {
    grid-column: auto;
    flex-direction: column;
    align-items: flex-end;
    padding-top: 0;
    border-top: 0;
    gap: var(--s-2);
  }
}

.cart-line-total {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
}

.cart-line-total strong {
  font-size: var(--fs-16);
  color: var(--c-text);
}

.remove-btn {
  min-height: 36px;
  color: var(--c-danger);
  font-size: var(--fs-13);
}

.cart-list-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--s-3);
  padding: var(--s-2) 0;
}

.danger-text-btn {
  color: var(--c-danger);
}

/* Summary Card */
.cart-summary-card {
  display: flex;
  flex-direction: column;
  gap: var(--s-3);
}

@media (min-width: 1024px) {
  .cart-summary-card {
    position: sticky;
    top: calc(var(--header-h) + var(--s-6));
  }
}

.cart-summary-card h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: var(--fs-20);
  color: var(--c-text);
}

.summary-line {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--s-3);
  padding: var(--s-2) 0;
  border-bottom: 1px solid var(--c-border);
  font-size: var(--fs-14);
  color: var(--c-text-2);
}

.summary-line strong {
  color: var(--c-text);
}

.summary-total {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: var(--s-2) 0;
  font-size: var(--fs-16);
}

.total-highlight {
  font-size: var(--fs-20);
  color: var(--c-primary);
}

.cart-alert {
  display: flex;
  align-items: flex-start;
  gap: var(--s-2);
  padding: var(--s-3);
  border-radius: var(--r-md);
  font-size: var(--fs-13);
  line-height: 1.5;
}

.cart-alert p {
  margin: 0;
}

.cart-alert-warning {
  background: var(--c-warning-soft);
  color: var(--c-warning);
}

.cart-alert-info {
  background: var(--c-surface-2);
  color: var(--c-text-2);
}

.cart-checkout-button {
  width: 100%;
}

.cart-cod-note {
  margin: 0;
  font-size: var(--fs-13);
  color: var(--c-text-2);
  line-height: var(--lh-normal);
}

/* Sticky Bottom Bar Mobile */
.cart-sticky-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 110;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--s-3);
  padding: var(--s-2) var(--gutter) calc(var(--s-2) + env(safe-area-inset-bottom, 0px));
  border-top: 1px solid var(--c-border);
  background: rgb(255 250 248 / 0.98);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  box-shadow: 0 -4px 16px rgb(63 38 48 / 0.08);
}

@media (min-width: 1024px) {
  .cart-sticky-bar {
    display: none;
  }
}

.cart-sticky-meta {
  display: flex;
  flex-direction: column;
}

.cart-sticky-meta span {
  font-size: var(--fs-12);
  color: var(--c-text-2);
}

.cart-sticky-meta strong {
  font-size: var(--fs-18);
  color: var(--c-primary);
}
</style>
