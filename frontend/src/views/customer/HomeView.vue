<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import AppSkeleton from '@/components/AppSkeleton.vue'
import AppEmptyState from '@/components/AppEmptyState.vue'
import AppErrorState from '@/components/AppErrorState.vue'
import CategoryQuickLinks from '@/components/CategoryQuickLinks.vue'
import ProductCard from '@/components/ProductCard.vue'
import ProductImage from '@/components/ProductImage.vue'
import { getHomeData } from '@/services/homeService'
import { useStoreSettingsStore } from '@/stores/storeSettings'
import { buildWhatsAppUrl } from '@/utils/whatsapp'

const storeSettings = useStoreSettingsStore()
const loading = ref(true)
const loadError = ref('')
const categories = ref([])
const products = ref([])
const isFallbackCatalog = ref(false)
const activeFilter = ref('Semua')
const activeSlide = ref(0)
const isSliderPaused = ref(false)
let sliderTimer

const heroWhatsAppUrl = computed(() => buildWhatsAppUrl(storeSettings.settings))

const filters = computed(() => {
  const productCategories = [...new Set(
    products.value
      .map((product) => String(product.categoryLabel || '').trim())
      .filter(Boolean),
  )]
  const dynamicNames = (productCategories.length > 0
    ? productCategories
    : categories.value.map((cat) => cat.name).filter(Boolean)
  ).slice(0, 4)
  return ['Semua', ...dynamicNames]
})

const slides = [
  {
    title: 'Beauty made personal.',
    description: 'Sentuhan rias natural dan produk terkurasi untuk setiap momen istimewa Anda.',
    art: 'cushion',
    image: '/images/products/velvet-matte-cushion.jpg',
    imageAlt: 'Koleksi Velvet Matte Cushion SPF 35 RiasKu',
    imagePosition: 'center',
    tag: 'Best Seller Cushion',
    action: 'Belanja Cushion',
    to: '/products',
  },
  {
    title: 'Glow with confidence.',
    description: 'Pilihan complexion dan lip care yang lembut dan nyaman dipakai seharian.',
    art: 'lip',
    image: '/images/products/glaze-tinted-lip-oil.jpg',
    imageAlt: 'Glaze Tinted Lip Oil Butter koleksi RiasKu',
    imagePosition: 'center',
    tag: 'Lip Care Favorit',
    action: 'Lihat Lip Care',
    to: '/products',
  },
  {
    title: 'Your moment, beautifully yours.',
    description: 'Reservasi layanan makeup profesional untuk wisuda, lamaran, dan pernikahan di Surabaya.',
    art: 'bridal',
    image: '/images/products/paket-rias-pengantin.jpg',
    imageAlt: 'Layanan Paket Rias Pengantin Modern RiasKu Surabaya',
    imagePosition: 'center 20%',
    tag: 'Studio Rias Surabaya',
    action: 'Jadwalkan Konsultasi',
    to: '/consultation',
  },
]

const currentSlide = computed(() => slides[activeSlide.value])
const filteredProducts = computed(() => {
  if (activeFilter.value === 'Semua') return products.value
  return products.value.filter(
    (product) => String(product.categoryLabel || '').toLowerCase() === activeFilter.value.toLowerCase(),
  )
})

function goToSlide(index) {
  activeSlide.value = (index + slides.length) % slides.length
}

function nextSlide() {
  goToSlide(activeSlide.value + 1)
}

function startSliderAutoplay() {
  stopSliderAutoplay()
  if (isSliderPaused.value) return
  sliderTimer = window.setInterval(nextSlide, 8500)
}

function stopSliderAutoplay() {
  if (sliderTimer) {
    window.clearInterval(sliderTimer)
    sliderTimer = null
  }
}

function toggleSliderPause() {
  isSliderPaused.value = !isSliderPaused.value
  if (isSliderPaused.value) {
    stopSliderAutoplay()
  } else {
    startSliderAutoplay()
  }
}

async function fetchHomeData() {
  loading.value = true
  loadError.value = ''
  try {
    const data = await getHomeData()
    categories.value = data.categories
    products.value = data.bestSellers
    isFallbackCatalog.value = Boolean(data.isFallbackCatalog)
  } catch (error) {
    loadError.value = 'Belum dapat memuat produk. Periksa koneksi Anda lalu coba lagi.'
    console.error(error)
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
    isSliderPaused.value = true
  } else {
    startSliderAutoplay()
  }
  fetchHomeData()
})

onBeforeUnmount(() => stopSliderAutoplay())
</script>

<template>
  <div class="home-page">
    <!-- Hero Editorial Studio Rias Surabaya -->
    <section class="hero-section page-container">
      <div class="hero-copy">
        <h1>Sentuhan Rias Natural untuk Momen Istimewa Anda.</h1>
        <p class="hero-lead">
          Koleksi kosmetik pilihan dan layanan tata rias profesional di Surabaya. Ringan di kulit dan nyaman dipakai seharian.
        </p>
        <div class="hero-actions">
          <RouterLink to="/products" class="button button-primary hero-cta-main">
            <span>Belanja Sekarang</span>
            <AppIcon name="arrow-right" :size="18" />
          </RouterLink>
          <a
            v-if="storeSettings.hasActiveWhatsApp && heroWhatsAppUrl"
            class="button button-outline"
            :href="heroWhatsAppUrl"
            target="_blank"
            rel="noopener noreferrer"
          >
            <AppIcon name="whatsapp" :size="18" />
            <span>Konsultasi Rias</span>
          </a>
          <RouterLink v-else to="/consultation" class="button button-outline">
            <AppIcon name="calendar" :size="18" />
            <span>Konsultasi Rias</span>
          </RouterLink>
        </div>
      </div>

      <div class="hero-visual" aria-roledescription="carousel" aria-label="Sorotan RiasKu">
        <div class="hero-photo-frame">
          <ProductImage
            :src="currentSlide.image"
            :alt="currentSlide.imageAlt || currentSlide.title"
            :fallback-art="currentSlide.art"
            width="440"
            height="550"
            :loading="activeSlide === 0 ? 'eager' : 'lazy'"
            :fetchpriority="activeSlide === 0 ? 'high' : undefined"
            :object-position="currentSlide.imagePosition || 'center'"
          />
          <div class="hero-photo-caption">
            <div>
              <strong>{{ currentSlide.title }}</strong>
              <span>{{ currentSlide.tag }}</span>
            </div>
            <RouterLink :to="currentSlide.to" class="button button-soft button-sm">
              <span>{{ currentSlide.action }}</span>
              <AppIcon name="chevron-right" :size="16" />
            </RouterLink>
          </div>
        </div>

        <div class="slider-controls">
          <div class="slider-dots" aria-label="Pilih sorotan">
            <button
              v-for="(slide, index) in slides"
              :key="slide.title"
              type="button"
              class="slider-dot-btn"
              :aria-label="`Tampilkan slide ${index + 1}: ${slide.title}`"
              :aria-current="activeSlide === index ? 'true' : undefined"
              :class="{ active: activeSlide === index }"
              @click="goToSlide(index)"
            >
              <span></span>
            </button>
          </div>
          <div class="slider-arrows">
            <button
              type="button"
              class="slider-ctrl-btn"
              :aria-label="isSliderPaused ? 'Putar sorotan otomatis' : 'Jeda sorotan otomatis'"
              @click="toggleSliderPause"
            >
              <AppIcon :name="isSliderPaused ? 'play' : 'pause'" :size="16" />
            </button>
            <button type="button" class="slider-ctrl-btn" aria-label="Slide sebelumnya" @click="goToSlide(activeSlide - 1)">
              <AppIcon name="chevron-left" :size="18" />
            </button>
            <button type="button" class="slider-ctrl-btn" aria-label="Slide berikutnya" @click="nextSlide">
              <AppIcon name="chevron-right" :size="18" />
            </button>
          </div>
        </div>
      </div>
    </section>

    <CategoryQuickLinks :categories="categories" />

    <!-- Terlaris / Produk Pilihan -->
    <section class="home-section page-container">
      <div class="section-heading">
        <div>
          <h2 class="section-heading-title">
            {{ isFallbackCatalog ? 'Pilihan Terbaru RiasKu' : 'Paling Diminati Pelanggan' }}
          </h2>
          <p class="section-desc">
            {{ isFallbackCatalog
              ? 'Koleksi produk pilihan yang siap dipesan dari RiasKu Surabaya.'
              : 'Produk favorit dengan penjualan dan ulasan terbaik dalam 90 hari terakhir.'
            }}
          </p>
        </div>
        <div v-if="filters.length > 1" class="filter-pills" aria-label="Filter kategori produk">
          <button
            v-for="filter in filters"
            :key="filter"
            type="button"
            class="filter-pill"
            :class="{ active: activeFilter === filter }"
            @click="activeFilter = filter"
          >
            {{ filter }}
          </button>
        </div>
      </div>

      <AppSkeleton v-if="loading" variant="card-grid" :count="4" />
      <AppErrorState
        v-else-if="loadError"
        title="Gagal memuat produk pilihan"
        :message="loadError"
        @retry="fetchHomeData"
      />
      <AppEmptyState
        v-else-if="filteredProducts.length === 0"
        icon="bag"
        title="Belum ada produk pada kategori ini"
        description="Coba pilih kategori lain atau buka seluruh katalog RiasKu."
        action-label="Lihat semua produk"
        @action="activeFilter = 'Semua'"
      />
      <div v-else class="product-grid">
        <ProductCard v-for="product in filteredProducts" :key="product.id" :product="product" />
      </div>

      <div class="section-bottom-link">
        <RouterLink to="/products" class="button button-outline">
          <span>Lihat Semua Produk</span>
          <AppIcon name="arrow-right" :size="17" />
        </RouterLink>
      </div>
    </section>

    <!-- Banner Konsultasi Rias Studio Surabaya -->
    <section class="home-section-compact page-container">
      <div class="consultation-banner">
        <div class="consultation-photo">
          <ProductImage
            src="/images/products/paket-rias-wisuda.jpg"
            alt="Layanan konsultasi dan makeup artist studio RiasKu Surabaya"
            fallback-art="bridal"
            width="360"
            height="270"
            object-position="center 20%"
          />
        </div>
        <div class="consultation-copy">
          <h2>Konsultasi Shade &amp; Reservasi Rias Surabaya</h2>
          <p>
            Bingung memilih shade cushion atau butuh MUA untuk wisuda, lamaran, dan pernikahan? Tim RiasKu siap membantu.
          </p>
          <div class="consultation-actions">
            <RouterLink to="/consultation" class="button button-primary">
              <span>Jadwalkan Konsultasi</span>
              <AppIcon name="arrow-right" :size="17" />
            </RouterLink>
            <RouterLink to="/ai-assistant" class="button button-outline">
              <AppIcon name="sparkles" :size="17" />
              <span>Tanya Asisten AI</span>
            </RouterLink>
          </div>
        </div>
      </div>
    </section>

    <!-- Kenapa RiasKu (§4.2) -->
    <section class="home-section page-container" aria-label="Keunggulan RiasKu">
      <div class="trust-grid">
        <article class="trust-card">
          <span class="trust-icon" aria-hidden="true">
            <AppIcon name="shield-check" :size="22" />
          </span>
          <div>
            <h3>Terkurasi &amp; BPOM</h3>
            <p>Formula lembut, nomor BPOM jelas, dan keterangan bahan terbuka di tiap produk.</p>
          </div>
        </article>

        <article class="trust-card">
          <span class="trust-icon" aria-hidden="true">
            <AppIcon name="truck" :size="22" />
          </span>
          <div>
            <h3>COD Kota Surabaya</h3>
            <p>Kurir toko mengantar langsung area Surabaya, plus pengiriman reguler ke seluruh Indonesia.</p>
          </div>
        </article>

        <article class="trust-card">
          <span class="trust-icon" aria-hidden="true">
            <AppIcon name="clock" :size="22" />
          </span>
          <div>
            <h3>Pre-Order 1–6 Hari</h3>
            <p>Varian yang sedang kosong tetap bisa dipesan dengan estimasi penyiapan yang pasti.</p>
          </div>
        </article>
      </div>
    </section>
  </div>
</template>

<style scoped>
.hero-section {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--s-4);
  padding-top: var(--s-4);
  padding-bottom: var(--s-5);
  align-items: center;
}

@media (min-width: 1024px) {
  .hero-section {
    grid-template-columns: 1.05fr 0.95fr;
    gap: var(--s-10);
    padding-top: var(--s-10);
    padding-bottom: var(--s-10);
  }
}

.hero-copy h1 {
  margin: 0 0 var(--s-3);
  font-family: var(--font-display);
  font-size: var(--fs-display);
  font-weight: 600;
  line-height: 1.12;
  letter-spacing: -0.02em;
  color: var(--c-text);
  text-wrap: balance;
}

.hero-lead {
  margin: 0 0 var(--s-5);
  max-width: 48ch;
  font-size: var(--fs-16);
  color: var(--c-text-2);
  line-height: var(--lh-normal);
}

.hero-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--s-2);
}

.hero-actions .button {
  padding-inline: var(--s-3);
  font-size: var(--fs-14);
}

@media (min-width: 768px) {
  .hero-actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--s-3);
  }

  .hero-actions .button {
    padding-inline: var(--s-5);
    font-size: var(--fs-14);
  }
}

.hero-visual {
  display: flex;
  flex-direction: column;
  gap: var(--s-3);
}

.hero-photo-frame {
  position: relative;
  width: 100%;
  max-width: 440px;
  aspect-ratio: 4 / 4;
  max-height: 268px;
  margin: 0 auto;
  border-radius: var(--r-xl);
  overflow: hidden;
  background: var(--c-surface-2);
  box-shadow: var(--shadow-2);
}

@media (min-width: 1024px) {
  .hero-photo-frame {
    aspect-ratio: 4 / 5;
    max-height: none;
  }
}

.hero-photo-caption {
  position: absolute;
  left: var(--s-3);
  right: var(--s-3);
  bottom: var(--s-3);
  padding: var(--s-3) var(--s-4);
  border-radius: var(--r-lg);
  background: rgb(255 250 248 / 0.94);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--s-3);
  box-shadow: var(--shadow-1);
}

.hero-photo-caption strong {
  display: block;
  font-family: var(--font-display);
  font-size: var(--fs-16);
  color: var(--c-text);
}

.hero-photo-caption span {
  display: block;
  font-size: var(--fs-13);
  color: var(--c-text-2);
}

.slider-controls {
  max-width: 440px;
  width: 100%;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.slider-dots {
  display: flex;
  align-items: center;
  gap: 2px;
}

.slider-dot-btn {
  min-width: 32px;
  min-height: var(--tap);
  padding: 0;
  border: 0;
  background: transparent;
  display: grid;
  place-items: center;
}

.slider-dot-btn span {
  width: 8px;
  height: 8px;
  border-radius: var(--r-pill);
  background: var(--c-border);
  transition: width var(--dur-2) var(--ease), background-color var(--dur-2) var(--ease);
}

.slider-dot-btn.active span {
  width: 24px;
  background: var(--c-primary);
}

.slider-arrows {
  display: flex;
  align-items: center;
  gap: var(--s-2);
}

.slider-ctrl-btn {
  width: var(--tap);
  height: var(--tap);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--c-border);
  border-radius: var(--r-pill);
  background: var(--c-surface);
  color: var(--c-text);
  transition: background-color var(--dur-1) var(--ease), border-color var(--dur-1) var(--ease);
}

.slider-ctrl-btn:hover {
  background: var(--c-surface-2);
  border-color: var(--c-primary);
  color: var(--c-primary);
}

/* Home Sections */
.home-section {
  padding-top: var(--s-8);
  padding-bottom: var(--s-8);
}

.home-section-compact {
  padding-top: var(--s-2);
  padding-bottom: var(--s-4);
}

.section-heading {
  display: flex;
  flex-direction: column;
  gap: var(--s-3);
  margin-bottom: var(--s-5);
}

@media (min-width: 768px) {
  .section-heading {
    flex-direction: row;
    align-items: flex-end;
    justify-content: space-between;
  }
}

.section-desc {
  margin: 0;
  font-size: var(--fs-14);
  color: var(--c-text-2);
}

.filter-pills {
  display: flex;
  align-items: center;
  gap: var(--s-2);
  overflow-x: auto;
  scrollbar-width: none;
  padding-bottom: 2px;
}

.filter-pills::-webkit-scrollbar {
  display: none;
}

.section-bottom-link {
  margin-top: var(--s-6);
  display: flex;
  justify-content: center;
}

/* Consultation Banner */
.consultation-banner {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--s-5);
  padding: var(--s-4);
  border-radius: var(--r-xl);
  background: var(--c-surface-2);
  align-items: center;
}

@media (min-width: 768px) {
  .consultation-banner {
    grid-template-columns: 280px 1fr;
    gap: var(--s-8);
    padding: var(--s-6);
  }
}

.consultation-photo {
  aspect-ratio: 4 / 3;
  border-radius: var(--r-lg);
  overflow: hidden;
  background: var(--c-surface);
}

.consultation-copy h2 {
  margin: 0 0 var(--s-2);
  font-family: var(--font-display);
  font-size: var(--fs-24);
  font-weight: 600;
  color: var(--c-text);
}

.consultation-copy p {
  margin: 0 0 var(--s-4);
  max-width: 54ch;
  font-size: var(--fs-14);
  color: var(--c-text-2);
  line-height: var(--lh-normal);
}

.consultation-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s-3);
}

/* Kenapa RiasKu */
.trust-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--s-3);
}

@media (min-width: 768px) {
  .trust-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--s-4);
  }
}

.trust-card {
  display: flex;
  align-items: flex-start;
  gap: var(--s-3);
  padding: var(--s-4);
  border: 1px solid var(--c-border);
  border-radius: var(--r-lg);
  background: var(--c-surface);
}

.trust-icon {
  width: var(--tap);
  height: var(--tap);
  border-radius: var(--r-md);
  background: var(--c-primary-soft);
  color: var(--c-primary);
  display: grid;
  place-items: center;
  flex: 0 0 auto;
}

.trust-card h3 {
  margin: 0 0 4px;
  font-size: var(--fs-16);
  font-weight: 700;
  color: var(--c-text);
}

.trust-card p {
  margin: 0;
  font-size: var(--fs-14);
  color: var(--c-text-2);
  line-height: var(--lh-normal);
}
</style>
