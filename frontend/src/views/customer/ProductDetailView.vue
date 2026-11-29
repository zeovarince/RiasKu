<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import AppErrorState from '@/components/AppErrorState.vue'
import AppIcon from '@/components/AppIcon.vue'
import AppSkeleton from '@/components/AppSkeleton.vue'
import ProductImage from '@/components/ProductImage.vue'
import RatingStars from '@/components/RatingStars.vue'
import ReviewForm from '@/components/ReviewForm.vue'
import ReviewList from '@/components/ReviewList.vue'
import { useCartStore } from '@/stores/cart'
import { useUiStore } from '@/stores/ui'
import { useAuthStore } from '@/stores/auth'
import { useStoreSettingsStore } from '@/stores/storeSettings'
import { getProductById } from '@/services/productService'
import { getProductReviews, createProductReview } from '@/services/reviewService'
import { formatRupiah } from '@/utils/currency'
import { buildWhatsAppUrl } from '@/utils/whatsapp'

const route = useRoute()
const cart = useCartStore()
const ui = useUiStore()
const auth = useAuthStore()
const storeSettings = useStoreSettingsStore()

const product = ref(null)
const loading = ref(true)
const error = ref('')
const quantity = ref(1)
const selectedVariantId = ref('')
const addedMessage = ref('')
const reviews = ref([])
const reviewsLoading = ref(false)
const reviewSubmitting = ref(false)
const reviewMessage = ref('')
const reviewError = ref('')

const activeTab = ref('desc')
const activePhotoIndex = ref(0)
const galleryTrackRef = ref(null)

const variants = computed(() => Array.isArray(product.value?.variants) ? product.value.variants : [])
const selectedVariant = computed(() => variants.value.find((variant) => String(variant.id) === String(selectedVariantId.value)) || variants.value[0] || null)
const stock = computed(() => Number(selectedVariant.value?.stock ?? product.value?.stock ?? 0))
const unitPrice = computed(() => Number(selectedVariant.value?.price ?? product.value?.price ?? 0))
const isSelectedVariantPreorder = computed(() => {
  if (!product.value) return false
  if (selectedVariant.value?.is_preorder_item !== undefined) {
    return Boolean(selectedVariant.value.is_preorder_item)
  }
  return stock.value <= 0 && Boolean(product.value.is_preorder)
})
const maxOrderQuantity = computed(() => {
  if (stock.value > 0) return stock.value
  if (isSelectedVariantPreorder.value) return 99
  return 1
})
const canAdd = computed(() => {
  if (product.value?.type === 'service') return false
  if (stock.value > 0) return quantity.value > 0 && quantity.value <= stock.value
  if (isSelectedVariantPreorder.value) return quantity.value > 0 && quantity.value <= 99
  return false
})
const stockStatusText = computed(() => {
  if (stock.value > 0) return `Tersedia (${stock.value} item)`
  if (isSelectedVariantPreorder.value) {
    return `Pre-Order${product.value?.preorder_estimate_days ? ` · Est. ${product.value.preorder_estimate_days} hari` : ''}`
  }
  return 'Stok Habis'
})
const stockBadgeClass = computed(() => {
  if (stock.value > 0) return 'pill-ready'
  if (isSelectedVariantPreorder.value) return 'pill-preorder'
  return 'pill-empty'
})
const productWhatsAppUrl = computed(() => buildWhatsAppUrl(storeSettings.settings, {
  productName: product.value?.name || '',
}))

const galleryPhotos = computed(() => {
  const photos = Array.isArray(product.value?.fotos) ? product.value.fotos : []
  const urls = photos.map((f) => f?.image_url).filter(Boolean)
  const primary = product.value?.image_url || product.value?.image
  if (primary && !urls.includes(primary)) {
    urls.unshift(primary)
  }
  return urls.length ? urls : ['']
})

const hasSpecsInfo = computed(() => {
  return Boolean(product.value?.short_ingredients || product.value?.bpom_number || product.value?.weight_grams)
})

function syncStickyBar() {
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 1024
  ui.setStickyBottomBar(Boolean(isMobile && product.value && !loading.value && !error.value))
}

function selectGalleryPhoto(index) {
  activePhotoIndex.value = index
  const track = galleryTrackRef.value
  if (track) {
    track.scrollTo({ left: track.clientWidth * index, behavior: 'smooth' })
  }
}

function onGalleryScroll() {
  const track = galleryTrackRef.value
  if (!track || track.clientWidth === 0) return
  activePhotoIndex.value = Math.round(track.scrollLeft / track.clientWidth)
}

function jumpToReviewsTab() {
  activeTab.value = 'reviews'
  const el = document.getElementById('product-detail-tabs')
  el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

watch(selectedVariantId, () => {
  quantity.value = 1
  addedMessage.value = ''
})

async function loadProduct(id) {
  loading.value = true
  error.value = ''
  product.value = null
  quantity.value = 1
  addedMessage.value = ''
  activePhotoIndex.value = 0
  try {
    product.value = await getProductById(id)
    selectedVariantId.value = variants.value[0]?.id ? String(variants.value[0].id) : ''
  } catch (err) {
    error.value = err.message || 'Detail produk belum dapat dimuat.'
  } finally {
    loading.value = false
    syncStickyBar()
  }
}

function addToCart() {
  if (!product.value || !canAdd.value) return
  cart.addItem(product.value, quantity.value, selectedVariant.value)
  addedMessage.value = `${product.value.name} berhasil ditambahkan ke keranjang.`
}

async function loadReviews(id) {
  reviewsLoading.value = true
  try {
    reviews.value = await getProductReviews(id)
  } catch {
    reviews.value = []
  } finally {
    reviewsLoading.value = false
  }
}

async function handleReviewSubmit(payload) {
  if (!product.value) return
  if (!auth.isAuthenticated) {
    reviewError.value = 'Silakan masuk terlebih dahulu untuk menulis ulasan.'
    ui.openModal('login')
    return
  }

  reviewSubmitting.value = true
  reviewMessage.value = ''
  reviewError.value = ''
  try {
    const created = await createProductReview(product.value.id, payload)
    if (created) {
      await Promise.all([loadReviews(product.value.id), loadProduct(product.value.id)])
      reviewMessage.value = 'Terima kasih! Ulasanmu berhasil disimpan.'
    }
  } catch (err) {
    reviewError.value = err.message || 'Gagal mengirim ulasan.'
  } finally {
    reviewSubmitting.value = false
  }
}

watch(
  () => route.params.id,
  (id) => {
    loadProduct(id)
    loadReviews(id)
  },
  { immediate: true },
)

function handleReviewCreated(event) {
  const productId = event.detail?.productId
  if (productId && String(productId) === String(route.params.id)) {
    loadReviews(route.params.id)
    loadProduct(route.params.id)
  }
}

onMounted(() => {
  window.addEventListener('riasku:review-created', handleReviewCreated)
  window.addEventListener('resize', syncStickyBar)
  syncStickyBar()
})

onBeforeUnmount(() => {
  window.removeEventListener('riasku:review-created', handleReviewCreated)
  window.removeEventListener('resize', syncStickyBar)
  ui.setStickyBottomBar(false)
})
</script>

<template>
  <section class="page-container inner-page product-detail-page">
    <nav class="detail-breadcrumb" aria-label="Navigasi lokasi">
      <RouterLink to="/products" class="text-link">
        <AppIcon name="arrow-left" :size="16" />
        <span>Kembali ke Katalog</span>
      </RouterLink>
    </nav>

    <AppSkeleton v-if="loading" variant="detail" />

    <AppErrorState
      v-else-if="error"
      title="Detail produk tidak tersedia"
      :message="error"
    >
      <template #action>
        <RouterLink to="/products" class="button button-outline">Kembali ke katalog</RouterLink>
      </template>
    </AppErrorState>

    <template v-else-if="product">
      <div class="detail-layout">
        <!-- Kolom Kiri: Galeri 4:5 Swipeable -->
        <div class="detail-gallery-col">
          <div class="detail-gallery-wrap">
            <div
              ref="galleryTrackRef"
              class="detail-gallery-track"
              @scroll.passive="onGalleryScroll"
            >
              <div
                v-for="(src, idx) in galleryPhotos"
                :key="src || idx"
                class="detail-gallery-slide"
              >
                <ProductImage
                  :src="src"
                  :alt="`${product.name} — foto ${idx + 1}`"
                  :fallback-art="product.art || 'cushion'"
                  width="560"
                  height="700"
                  :loading="idx === 0 ? 'eager' : 'lazy'"
                  :fetchpriority="idx === 0 ? 'high' : undefined"
                  :object-position="String(src).includes('paket-rias') ? 'center 20%' : 'center'"
                />
              </div>
            </div>

            <span v-if="product.tag" class="gallery-corner-tag">{{ product.tag }}</span>

            <div v-if="galleryPhotos.length > 1" class="gallery-dots" aria-label="Indikator foto">
              <button
                v-for="(_, idx) in galleryPhotos"
                :key="idx"
                type="button"
                class="gallery-dot-btn"
                :class="{ active: activePhotoIndex === idx }"
                :aria-label="`Foto ${idx + 1}`"
                @click="selectGalleryPhoto(idx)"
              >
                <span></span>
              </button>
            </div>
          </div>
        </div>

        <!-- Kolom Kanan: Info & Beli (lengket di desktop) -->
        <div class="detail-info-col">
          <div class="detail-meta-top">
            <span class="detail-category">{{ product.categoryLabel || 'Koleksi RiasKu' }}</span>
            <span v-if="product.sku" class="detail-sku tabular-nums">{{ product.sku }}</span>
          </div>

          <h1 class="detail-title">{{ product.name }}</h1>

          <div class="detail-rating-row">
            <RatingStars :model-value="Number(product.rating || 0)" size="1rem" />
            <span class="rating-summary-text tabular-nums">
              {{ product.rating || '—' }} ({{ product.reviewCount ?? reviews.length }} ulasan)
            </span>
            <button type="button" class="text-button" @click="jumpToReviewsTab">
              Lihat ulasan
            </button>
          </div>

          <div class="detail-price-box">
            <strong class="detail-price tabular-nums">{{ formatRupiah(unitPrice) }}</strong>
            <span class="stock-pill" :class="stockBadgeClass">{{ stockStatusText }}</span>
          </div>

          <!-- Pilih Varian pakai Chip (bukan <select>) -->
          <div v-if="variants.length" class="detail-variants">
            <span class="detail-section-label">
              Pilih varian: <strong>{{ selectedVariant?.name }}</strong>
            </span>
            <div class="variant-chip-list" role="radiogroup" aria-label="Pilih varian produk">
              <button
                v-for="variant in variants"
                :key="variant.id"
                type="button"
                class="filter-pill variant-chip"
                :class="{ active: String(variant.id) === String(selectedVariantId) }"
                role="radio"
                :aria-checked="String(variant.id) === String(selectedVariantId)"
                @click="selectedVariantId = String(variant.id)"
              >
                <span>{{ variant.name }}</span>
                <small v-if="Number(variant.stock ?? 0) > 0" class="variant-stock-tag tabular-nums">
                  ({{ variant.stock }})
                </small>
                <small v-else-if="product.is_preorder" class="variant-stock-tag">(PO)</small>
                <small v-else class="variant-stock-tag">(Habis)</small>
              </button>
            </div>
          </div>

          <!-- Info Pre-Order (PPL-22) -->
          <div v-if="isSelectedVariantPreorder" class="detail-po-notice" role="note">
            <AppIcon name="clock" :size="18" />
            <p>
              Varian ini dipesan dengan sistem <strong>Pre-Order</strong> (estimasi penyiapan
              <strong>{{ product.preorder_estimate_days || 3 }} hari kerja</strong> sebelum dikirim).
            </p>
          </div>

          <!-- Kontrol Beli Desktop -->
          <div v-if="product.type !== 'service'" class="desktop-buy-controls">
            <div class="detail-quantity" aria-label="Jumlah produk">
              <button type="button" aria-label="Kurangi jumlah" :disabled="quantity <= 1" @click="quantity--">
                <AppIcon name="minus" :size="16" />
              </button>
              <input
                v-model.number="quantity"
                type="number"
                min="1"
                :max="maxOrderQuantity"
                aria-label="Jumlah beli"
                class="tabular-nums"
              />
              <button type="button" aria-label="Tambah jumlah" :disabled="!canAdd || quantity >= maxOrderQuantity" @click="quantity++">
                <AppIcon name="plus" :size="16" />
              </button>
            </div>
            <button
              class="button button-primary buy-main-btn"
              type="button"
              :disabled="!canAdd"
              @click="addToCart"
            >
              <AppIcon :name="isSelectedVariantPreorder ? 'clock' : 'plus'" :size="18" />
              <span>{{ isSelectedVariantPreorder ? 'Pre-Order Sekarang' : 'Tambah ke Keranjang' }}</span>
            </button>
          </div>
          <RouterLink v-else to="/consultation" class="button button-primary desktop-buy-controls">
            <AppIcon name="calendar" :size="18" />
            <span>Konsultasi Jadwal Rias</span>
          </RouterLink>

          <p v-if="addedMessage" class="form-notice notice-success" role="status">
            {{ addedMessage }} <RouterLink to="/cart">Lihat keranjang</RouterLink>
          </p>
          <p v-if="!canAdd && product.type !== 'service'" class="form-error">
            Produk atau varian ini sedang tidak tersedia untuk dipesan.
          </p>

          <ul class="detail-benefits">
            <li><AppIcon name="shield-check" :size="17" /> <span>Produk terkurasi resmi RiasKu</span></li>
            <li><AppIcon name="truck" :size="17" /> <span>COD area Surabaya &amp; kirim seluruh Indonesia</span></li>
          </ul>

          <div class="detail-secondary-actions">
            <a
              v-if="storeSettings.hasActiveWhatsApp && productWhatsAppUrl"
              class="button button-outline button-sm"
              :href="productWhatsAppUrl"
              target="_blank"
              rel="noopener noreferrer"
            >
              <AppIcon name="whatsapp" :size="16" />
              <span>Tanya via WhatsApp</span>
            </a>
            <button
              class="button button-soft button-sm"
              type="button"
              @click="ui.openModal('ai', { productId: product.id, initialPrompt: `Jelaskan varian, stok, dan kecocokan ${product.name}` })"
            >
              <AppIcon name="sparkles" :size="16" />
              <span>Tanya AI Produk Ini</span>
            </button>
          </div>
        </div>
      </div>

      <!-- Tab: Deskripsi · Kandungan & BPOM · Ulasan -->
      <div id="product-detail-tabs" class="detail-tabs-section">
        <div class="detail-tab-list" role="tablist" aria-label="Informasi produk">
          <button
            type="button"
            role="tab"
            class="detail-tab-btn"
            :class="{ active: activeTab === 'desc' }"
            :aria-selected="activeTab === 'desc'"
            @click="activeTab = 'desc'"
          >
            Deskripsi
          </button>
          <button
            type="button"
            role="tab"
            class="detail-tab-btn"
            :class="{ active: activeTab === 'specs' }"
            :aria-selected="activeTab === 'specs'"
            @click="activeTab = 'specs'"
          >
            Kandungan &amp; BPOM
          </button>
          <button
            type="button"
            role="tab"
            class="detail-tab-btn"
            :class="{ active: activeTab === 'reviews' }"
            :aria-selected="activeTab === 'reviews'"
            @click="activeTab = 'reviews'"
          >
            Ulasan ({{ product.reviewCount ?? reviews.length }})
          </button>
        </div>

        <div v-if="activeTab === 'desc'" role="tabpanel" class="detail-tab-panel">
          <p class="detail-description-body">{{ product.description || 'Deskripsi produk belum tersedia.' }}</p>
        </div>

        <div v-else-if="activeTab === 'specs'" role="tabpanel" class="detail-tab-panel">
          <dl v-if="hasSpecsInfo" class="specs-list">
            <div v-if="product.brand" class="specs-row">
              <dt>Merek</dt>
              <dd>{{ product.brand }}</dd>
            </div>
            <div v-if="product.bpom_number" class="specs-row">
              <dt>Nomor BPOM</dt>
              <dd class="tabular-nums">{{ product.bpom_number }}</dd>
            </div>
            <div v-if="product.weight_grams" class="specs-row">
              <dt>Berat Bersih / Paket</dt>
              <dd class="tabular-nums">{{ product.weight_grams }} gram</dd>
            </div>
            <div v-if="product.short_ingredients" class="specs-row">
              <dt>Kandungan Utama</dt>
              <dd>{{ product.short_ingredients }}</dd>
            </div>
          </dl>
          <p v-else class="detail-description-body">Informasi kandungan dan BPOM sedang dilengkapi tim RiasKu.</p>
        </div>

        <div v-else role="tabpanel" class="detail-tab-panel">
          <div class="reviews-panel-head">
            <h2>Rating &amp; Ulasan Pembeli</h2>
            <button class="button button-outline button-sm" type="button" @click="ui.openModal('review', { product })">
              <AppIcon name="edit" :size="16" />
              <span>Tulis Ulasan Cepat</span>
            </button>
          </div>
          <p v-if="reviewMessage" class="form-notice notice-success" role="status">{{ reviewMessage }}</p>
          <p v-if="reviewError" class="form-error" role="alert">{{ reviewError }}</p>
          <div class="product-reviews-grid">
            <ReviewList :reviews="reviews" :loading="reviewsLoading" />
            <ReviewForm
              :submitting="reviewSubmitting"
              :require-login="!auth.isAuthenticated"
              @submit="handleReviewSubmit"
              @require-login="ui.openModal('login')"
            />
          </div>
        </div>
      </div>

      <!-- Sticky Bottom Buy Bar (khusus HP < 1024px) -->
      <div class="sticky-buy-bar">
        <div class="sticky-price-meta">
          <span class="sticky-label">Harga</span>
          <strong class="tabular-nums">{{ formatRupiah(unitPrice) }}</strong>
        </div>

        <template v-if="product.type !== 'service'">
          <div class="sticky-qty" aria-label="Jumlah beli">
            <button type="button" aria-label="Kurangi jumlah" :disabled="quantity <= 1" @click="quantity--">
              <AppIcon name="minus" :size="16" />
            </button>
            <span class="tabular-nums">{{ quantity }}</span>
            <button type="button" aria-label="Tambah jumlah" :disabled="!canAdd || quantity >= maxOrderQuantity" @click="quantity++">
              <AppIcon name="plus" :size="16" />
            </button>
          </div>

          <button
            class="button button-primary sticky-cta-btn"
            type="button"
            :disabled="!canAdd"
            @click="addToCart"
          >
            {{ isSelectedVariantPreorder ? 'Pre-Order Sekarang' : '+ Keranjang' }}
          </button>
        </template>

        <RouterLink v-else to="/consultation" class="button button-primary sticky-cta-btn">
          Konsultasi Jadwal
        </RouterLink>
      </div>
    </template>
  </section>
</template>

<style scoped>
.detail-breadcrumb {
  margin-bottom: var(--s-3);
}

.detail-layout {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--s-5);
}

@media (min-width: 1024px) {
  .detail-layout {
    grid-template-columns: 7fr 5fr;
    gap: var(--s-10);
    align-items: start;
  }
}

.detail-gallery-wrap {
  position: relative;
  border-radius: var(--r-xl);
  overflow: hidden;
  background: var(--c-surface-2);
  border: 1px solid var(--c-border);
}

.detail-gallery-track {
  display: flex;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  scrollbar-width: none;
}

.detail-gallery-track::-webkit-scrollbar {
  display: none;
}

.detail-gallery-slide {
  flex: 0 0 100%;
  aspect-ratio: 4 / 5;
  max-height: 440px;
}

@media (min-width: 1024px) {
  .detail-gallery-slide {
    max-height: none;
  }
}

.gallery-corner-tag {
  position: absolute;
  top: var(--s-3);
  left: var(--s-3);
  padding: 4px 10px;
  border-radius: var(--r-pill);
  background: rgb(255 250 248 / 0.92);
  color: var(--c-text);
  font-size: var(--fs-12);
  font-weight: 700;
  box-shadow: var(--shadow-1);
}

.gallery-dots {
  position: absolute;
  left: 50%;
  bottom: var(--s-3);
  transform: translateX(-50%);
  display: flex;
  gap: var(--s-1);
  padding: 4px var(--s-2);
  border-radius: var(--r-pill);
  background: rgb(63 38 48 / 0.45);
}

.gallery-dot-btn {
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  background: transparent;
  display: grid;
  place-items: center;
}

.gallery-dot-btn span {
  width: 7px;
  height: 7px;
  border-radius: var(--r-pill);
  background: rgb(255 255 255 / 0.55);
}

.gallery-dot-btn.active span {
  width: 16px;
  background: #ffffff;
}

/* Info column */
.detail-info-col {
  display: flex;
  flex-direction: column;
  gap: var(--s-3);
}

@media (min-width: 1024px) {
  .detail-info-col {
    position: sticky;
    top: calc(var(--header-h) + var(--s-6));
  }
}

.detail-meta-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--s-2);
}

.detail-category {
  font-size: var(--fs-13);
  font-weight: 700;
  color: var(--c-primary);
}

.detail-sku {
  font-size: var(--fs-13);
  color: var(--c-text-2);
}

.detail-title {
  margin: 0;
  font-family: var(--font-display);
  font-size: var(--fs-24);
  font-weight: 600;
  line-height: var(--lh-tight);
  color: var(--c-text);
  text-wrap: balance;
}

@media (min-width: 1024px) {
  .detail-title {
    font-size: var(--fs-32);
  }
}

.detail-rating-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--s-2);
  font-size: var(--fs-14);
  color: var(--c-text-2);
}

.detail-price-box {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--s-3);
  padding: var(--s-3) 0;
  border-top: 1px solid var(--c-border);
  border-bottom: 1px solid var(--c-border);
}

.detail-price {
  font-size: var(--fs-24);
  font-weight: 800;
  color: var(--c-primary);
}

.detail-variants {
  display: flex;
  flex-direction: column;
  gap: var(--s-2);
}

.detail-section-label {
  font-size: var(--fs-14);
  color: var(--c-text-2);
}

.detail-section-label strong {
  color: var(--c-text);
}

.variant-chip-list {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s-2);
}

.variant-chip {
  font-size: var(--fs-13);
}

.variant-stock-tag {
  font-size: var(--fs-12);
  opacity: 0.85;
}

.detail-po-notice {
  display: flex;
  align-items: flex-start;
  gap: var(--s-2);
  padding: var(--s-3) var(--s-4);
  border-radius: var(--r-md);
  background: var(--c-warning-soft);
  color: var(--c-warning);
  font-size: var(--fs-14);
  line-height: var(--lh-normal);
}

.detail-po-notice p {
  margin: 0;
}

.desktop-buy-controls {
  display: none;
}

@media (min-width: 1024px) {
  .desktop-buy-controls {
    display: flex;
    align-items: center;
    gap: var(--s-3);
    margin-top: var(--s-1);
  }
}

.detail-quantity {
  display: inline-flex;
  align-items: center;
  border: 1px solid var(--c-border);
  border-radius: var(--r-pill);
  background: var(--c-surface);
  padding: 2px;
}

.detail-quantity button {
  width: var(--tap);
  height: var(--tap);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: var(--r-pill);
  background: transparent;
  color: var(--c-text);
}

.detail-quantity button:disabled {
  opacity: 0.35;
}

.detail-quantity input {
  width: 44px;
  border: 0;
  outline: none;
  background: transparent;
  text-align: center;
  font-size: var(--fs-16);
  font-weight: 700;
}

.buy-main-btn {
  flex: 1 1 auto;
}

.detail-benefits {
  list-style: none;
  margin: var(--s-2) 0 0;
  padding: var(--s-3);
  border-radius: var(--r-md);
  background: var(--c-surface-2);
  display: flex;
  flex-direction: column;
  gap: var(--s-2);
}

.detail-benefits li {
  display: flex;
  align-items: center;
  gap: var(--s-2);
  font-size: var(--fs-14);
  color: var(--c-text-2);
}

.detail-benefits svg {
  color: var(--c-primary);
  flex: 0 0 auto;
}

.detail-secondary-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s-2);
}

/* Tabs */
.detail-tabs-section {
  margin-top: var(--s-8);
  padding-top: var(--s-6);
  border-top: 1px solid var(--c-border);
}

.detail-tab-list {
  display: flex;
  gap: var(--s-2);
  overflow-x: auto;
  scrollbar-width: none;
  border-bottom: 1px solid var(--c-border);
  margin-bottom: var(--s-5);
}

.detail-tab-list::-webkit-scrollbar {
  display: none;
}

.detail-tab-btn {
  min-height: var(--tap);
  padding: var(--s-2) var(--s-4);
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--c-text-2);
  font-size: var(--fs-14);
  font-weight: 600;
  white-space: nowrap;
}

.detail-tab-btn.active {
  color: var(--c-primary);
  border-bottom-color: var(--c-primary);
  font-weight: 700;
}

.detail-description-body {
  margin: 0;
  max-width: 70ch;
  font-size: var(--fs-16);
  color: var(--c-text);
  line-height: var(--lh-normal);
  white-space: pre-line;
}

.specs-list {
  margin: 0;
  max-width: 720px;
  border: 1px solid var(--c-border);
  border-radius: var(--r-md);
  background: var(--c-surface);
  overflow: hidden;
}

.specs-row {
  display: grid;
  grid-template-columns: 1fr;
  gap: 4px;
  padding: var(--s-3) var(--s-4);
  border-bottom: 1px solid var(--c-border);
}

@media (min-width: 768px) {
  .specs-row {
    grid-template-columns: 200px 1fr;
    gap: var(--s-4);
  }
}

.specs-row:last-child {
  border-bottom: 0;
}

.specs-row dt {
  font-size: var(--fs-13);
  font-weight: 700;
  color: var(--c-text-2);
}

.specs-row dd {
  margin: 0;
  font-size: var(--fs-14);
  color: var(--c-text);
}

.reviews-panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--s-3);
  margin-bottom: var(--s-4);
}

.reviews-panel-head h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: var(--fs-20);
  color: var(--c-text);
}

.product-reviews-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--s-5);
  margin-top: var(--s-3);
}

@media (min-width: 1024px) {
  .product-reviews-grid {
    grid-template-columns: 1.3fr 1fr;
    align-items: start;
  }
}

/* Sticky Bottom Buy Bar (Mobile < 1024px) */
.sticky-buy-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 110;
  display: flex;
  align-items: center;
  gap: var(--s-2);
  padding: var(--s-2) var(--gutter) calc(var(--s-2) + env(safe-area-inset-bottom, 0px));
  border-top: 1px solid var(--c-border);
  background: rgb(255 250 248 / 0.98);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  box-shadow: 0 -4px 16px rgb(63 38 48 / 0.08);
}

@media (min-width: 1024px) {
  .sticky-buy-bar {
    display: none;
  }
}

.sticky-price-meta {
  display: flex;
  flex-direction: column;
  min-width: 0;
  margin-right: auto;
}

.sticky-label {
  font-size: var(--fs-12);
  color: var(--c-text-2);
  line-height: 1.1;
}

.sticky-price-meta strong {
  font-size: var(--fs-16);
  font-weight: 800;
  color: var(--c-primary);
  white-space: nowrap;
}

.sticky-qty {
  display: inline-flex;
  align-items: center;
  border: 1px solid var(--c-border);
  border-radius: var(--r-pill);
  background: var(--c-surface);
}

.sticky-qty button {
  width: 36px;
  height: var(--tap);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 0;
  background: transparent;
  color: var(--c-text);
}

.sticky-qty button:disabled {
  opacity: 0.35;
}

.sticky-qty span {
  min-width: 22px;
  text-align: center;
  font-size: var(--fs-14);
  font-weight: 700;
}

.sticky-cta-btn {
  flex: 0 0 auto;
  padding: 0 var(--s-4);
}
</style>
