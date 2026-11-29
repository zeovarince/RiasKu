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
const slideCycle = ref(0)
const isSliderPaused = ref(false)
const isHeroHovered = ref(false)
const SLIDE_INTERVAL_MS = 6500
let sliderTimer

const heroWhatsAppUrl = computed(() => buildWhatsAppUrl(storeSettings.settings))
const isAutoplayHalted = computed(() => isSliderPaused.value || isHeroHovered.value)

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
    id: 'cushion',
    label: 'Complexion',
    headline: 'Sentuhan Rias Natural untuk Momen Istimewa Anda.',
    desktopWebp: '/images/hero/hero-01-cushion.webp',
    mobileWebp: '/images/hero/hero-01-cushion-mobile.webp',
    fallbackJpg: '/images/hero/hero-01-cushion.jpg',
    imageAlt: 'Koleksi Velvet Matte Cushion SPF 35 RiasKu di atas batu travertine hangat',
    primaryAction: 'Belanja Sekarang',
    primaryTo: '/products',
    secondaryType: 'whatsapp',
    secondaryAction: 'Konsultasi Rias',
    secondaryTo: '/consultation',
  },
  {
    id: 'lipcare',
    label: 'Lip Care',
    headline: 'Kilau Bibir Lembut, Nyaman Dipakai Seharian.',
    desktopWebp: '/images/hero/hero-02-lipcare.webp',
    mobileWebp: '/images/hero/hero-02-lipcare-mobile.webp',
    fallbackJpg: '/images/hero/hero-02-lipcare.jpg',
    imageAlt: 'Koleksi Lip Oil dan Lip Tint RiasKu bernuansa rose dan mauve',
    primaryAction: 'Jelajahi Katalog',
    primaryTo: '/products',
    secondaryType: 'route',
    secondaryAction: 'Tanya Shade ke AI',
    secondaryTo: '/ai-assistant',
  },
  {
    id: 'studio',
    label: 'Studio Rias',
    headline: 'Studio Rias Profesional untuk Hari Bersejarah.',
    desktopWebp: '/images/hero/hero-03-studio.webp',
    mobileWebp: '/images/hero/hero-03-studio-mobile.webp',
    fallbackJpg: '/images/hero/hero-03-studio.jpg',
    imageAlt: 'Meja rias profesional studio RiasKu Surabaya dengan cermin, kuas silk, dan palet eyeshadow',
    primaryAction: 'Booking Rias',
    primaryTo: '/consultation',
    secondaryType: 'route',
    secondaryAction: 'Lihat Paket Rias',
    secondaryTo: '/products',
  },
]

const currentSlide = computed(() => slides[activeSlide.value])
const currentHeadlineWords = computed(() => currentSlide.value.headline.split(' '))
const filteredProducts = computed(() => {
  if (activeFilter.value === 'Semua') return products.value
  return products.value.filter(
    (product) => String(product.categoryLabel || '').toLowerCase() === activeFilter.value.toLowerCase(),
  )
})

function goToSlide(index) {
  activeSlide.value = (index + slides.length) % slides.length
  slideCycle.value += 1
  if (!isAutoplayHalted.value) {
    startSliderAutoplay()
  }
}

function startSliderAutoplay() {
  stopSliderAutoplay()
  if (isAutoplayHalted.value) return
  sliderTimer = window.setInterval(() => {
    activeSlide.value = (activeSlide.value + 1) % slides.length
    slideCycle.value += 1
  }, SLIDE_INTERVAL_MS)
}

function stopSliderAutoplay() {
  if (sliderTimer) {
    window.clearInterval(sliderTimer)
    sliderTimer = null
  }
}

function handleHeroPointerEnter() {
  isHeroHovered.value = true
  stopSliderAutoplay()
}

function handleHeroPointerLeave() {
  isHeroHovered.value = false
  if (!isSliderPaused.value) {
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
    <!-- Hero Full-Screen Editorial Studio Rias Surabaya -->
    <section
      class="hero-stage"
      :class="{ 'is-paused': isAutoplayHalted }"
      aria-roledescription="carousel"
      aria-label="Sorotan utama RiasKu"
      @mouseenter="handleHeroPointerEnter"
      @mouseleave="handleHeroPointerLeave"
    >
      <div class="hero-slides" aria-hidden="true">
        <figure
          v-for="(slide, index) in slides"
          :key="slide.id"
          class="hero-slide"
          :class="{ 'is-active': activeSlide === index }"
        >
          <picture class="hero-picture">
            <source media="(min-width: 768px)" :srcset="slide.desktopWebp" type="image/webp" />
            <source :srcset="slide.mobileWebp" type="image/webp" />
            <img
              :src="slide.fallbackJpg"
              :alt="slide.imageAlt"
              width="1600"
              height="900"
              :loading="index === 0 ? 'eager' : 'lazy'"
              :decoding="index === 0 ? 'sync' : 'async'"
              :fetchpriority="index === 0 ? 'high' : undefined"
              class="hero-slide-img"
            />
          </picture>
        </figure>
      </div>

      <div class="hero-scrim" aria-hidden="true"></div>

      <div class="hero-inner page-container">
        <div class="hero-copy-wrap">
          <Transition name="hero-copy" mode="out-in">
            <div :key="`${currentSlide.id}-${slideCycle}`" class="hero-copy">
              <h1 class="hero-headline" :aria-label="currentSlide.headline">
                <span
                  v-for="(word, wordIndex) in currentHeadlineWords"
                  :key="`${currentSlide.id}-${wordIndex}`"
                  class="hero-word-mask"
                  aria-hidden="true"
                >
                  <span class="hero-word" :style="{ '--word-i': wordIndex }">{{ word }}</span>
                </span>
              </h1>

              <div class="hero-actions">
                <RouterLink :to="currentSlide.primaryTo" class="button button-primary hero-cta-main">
                  <span>{{ currentSlide.primaryAction }}</span>
                  <AppIcon name="arrow-right" :size="18" />
                </RouterLink>

                <a
                  v-if="currentSlide.secondaryType === 'whatsapp' && storeSettings.hasActiveWhatsApp && heroWhatsAppUrl"
                  class="button hero-cta-secondary"
                  :href="heroWhatsAppUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <AppIcon name="whatsapp" :size="18" />
                  <span>{{ currentSlide.secondaryAction }}</span>
                </a>
                <RouterLink v-else :to="currentSlide.secondaryTo" class="button hero-cta-secondary">
                  <AppIcon :name="currentSlide.secondaryTo === '/ai-assistant' ? 'sparkles' : 'calendar'" :size="18" />
                  <span>{{ currentSlide.secondaryAction }}</span>
                </RouterLink>
              </div>
            </div>
          </Transition>
        </div>

        <div class="hero-controls-bar">
          <div class="hero-progress-nav" role="tablist" aria-label="Pilih sorotan utama">
            <button
              v-for="(slide, index) in slides"
              :key="slide.id"
              type="button"
              role="tab"
              class="hero-progress-btn"
              :aria-selected="activeSlide === index ? 'true' : 'false'"
              :aria-label="`Tampilkan slide ${index + 1}: ${slide.label}`"
              :class="{ 'is-active': activeSlide === index }"
              @click="goToSlide(index)"
            >
              <span class="hero-progress-label">{{ slide.label }}</span>
              <span class="hero-progress-track">
                <span
                  v-if="activeSlide === index"
                  :key="`${activeSlide}-${slideCycle}`"
                  class="hero-progress-fill"
                ></span>
              </span>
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
/* Full-Screen Edge-to-Edge Editorial Hero (extends behind transparent navbar) */
.hero-stage {
  position: relative;
  width: 100%;
  margin-top: calc(var(--header-h) * -1);
  min-height: clamp(580px, calc(100svh - var(--tabbar-h)), 740px);
  overflow: hidden;
  background: var(--c-surface-2);
  display: flex;
  align-items: stretch;
  border-bottom: 1px solid var(--c-border);
}

@media (min-width: 768px) {
  .hero-stage {
    min-height: clamp(620px, calc(100svh - var(--tabbar-h)), 800px);
  }
}

@media (min-width: 1024px) {
  .hero-stage {
    height: clamp(640px, 100svh, 900px);
    min-height: 640px;
  }
}

.hero-slides {
  position: absolute;
  inset: 0;
  z-index: 0;
}

.hero-slide {
  position: absolute;
  inset: 0;
  margin: 0;
  opacity: 0;
  transition: opacity 850ms var(--ease);
  pointer-events: none;
}

.hero-slide.is-active {
  opacity: 1;
}

.hero-picture {
  display: block;
  width: 100%;
  height: 100%;
}

.hero-slide-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 28%;
  transform: scale(1.045);
  transition: transform 6500ms ease-out;
  will-change: transform;
}

.hero-slide.is-active .hero-slide-img {
  transform: scale(1);
}

@media (min-width: 1024px) {
  .hero-slide-img {
    object-position: 62% center;
  }
}

/* Warm editorial veil guaranteeing >= 7:1 contrast without muddying photography */
.hero-scrim {
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  background: linear-gradient(
    180deg,
    rgb(255 250 248 / 0.08) 0%,
    rgb(255 250 248 / 0.26) 36%,
    rgb(255 250 248 / 0.86) 62%,
    rgb(255 250 248 / 0.96) 100%
  );
}

@media (min-width: 1024px) {
  .hero-scrim {
    background: linear-gradient(
      90deg,
      rgb(255 250 248 / 0.92) 0%,
      rgb(255 250 248 / 0.78) 34%,
      rgb(255 250 248 / 0.28) 54%,
      rgb(255 250 248 / 0) 72%
    );
  }
}

.hero-inner {
  position: relative;
  z-index: 2;
  width: 100%;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  gap: var(--s-5);
  padding-top: calc(var(--header-h) + var(--s-12));
  padding-bottom: var(--s-6);
}

@media (min-width: 1024px) {
  .hero-inner {
    justify-content: space-between;
    padding-top: calc(var(--header-h) + var(--s-10));
    padding-bottom: var(--s-8);
  }
}

.hero-copy-wrap {
  margin-top: auto;
  max-width: 580px;
}

@media (min-width: 1024px) {
  .hero-copy-wrap {
    margin-block: auto;
    max-width: 560px;
  }
}

.hero-headline {
  margin: 0 0 var(--s-6);
  font-family: var(--font-display);
  font-size: clamp(2rem, 1.45rem + 2.7vw, 3.45rem);
  font-weight: 600;
  line-height: 1.12;
  letter-spacing: -0.02em;
  color: var(--c-text);
  display: flex;
  flex-wrap: wrap;
  column-gap: 0.28em;
  row-gap: 0.06em;
  animation: heroHeadlineFloat 5.6s ease-in-out 0.9s infinite;
  will-change: transform;
}

.hero-word-mask {
  display: inline-block;
  overflow: hidden;
  padding-bottom: 0.06em;
  margin-bottom: -0.06em;
}

.hero-word {
  display: inline-block;
  opacity: 0;
  transform: translate3d(0, 108%, 0);
  animation: heroWordRise 720ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
  animation-delay: calc(var(--word-i, 0) * 58ms);
  will-change: transform, opacity;
}

@keyframes heroWordRise {
  from {
    opacity: 0;
    transform: translate3d(0, 108%, 0);
  }
  to {
    opacity: 1;
    transform: translate3d(0, 0, 0);
  }
}

@keyframes heroHeadlineFloat {
  0%,
  100% {
    transform: translate3d(0, 0, 0);
  }
  50% {
    transform: translate3d(0, -6px, 0);
  }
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

.hero-cta-secondary {
  border: 1px solid var(--c-border);
  background: rgb(255 250 248 / 0.92);
  color: var(--c-text);
}

.hero-cta-secondary:hover {
  border-color: var(--c-primary);
  background: var(--c-surface);
  color: var(--c-primary);
}

@media (min-width: 768px) {
  .hero-actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--s-3);
  }

  .hero-actions .button {
    padding-inline: var(--s-5);
  }
}

/* Smooth slide text transition */
.hero-copy-enter-active,
.hero-copy-leave-active {
  transition: opacity 240ms var(--ease), transform 240ms var(--ease);
}

.hero-copy-enter-from {
  opacity: 0;
  transform: translateY(8px);
}

.hero-copy-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

/* Minimal editorial controls bar */
.hero-controls-bar {
  display: flex;
  flex-direction: column;
  gap: var(--s-3);
  padding-top: var(--s-2);
  padding-right: 64px;
}

@media (min-width: 768px) {
  .hero-controls-bar {
    flex-direction: row;
    align-items: flex-end;
    justify-content: space-between;
    gap: var(--s-6);
  }
}

.hero-progress-nav {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--s-2);
  width: 100%;
  max-width: 440px;
}

.hero-progress-btn {
  min-height: var(--tap);
  padding: var(--s-2) 0;
  border: 0;
  background: transparent;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  gap: 6px;
  text-align: left;
  color: var(--c-text-2);
  transition: color var(--dur-1) var(--ease);
}

.hero-progress-btn.is-active,
.hero-progress-btn:hover {
  color: var(--c-text);
}

.hero-progress-label {
  font-size: var(--fs-12);
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

@media (min-width: 480px) {
  .hero-progress-nav {
    gap: var(--s-3);
  }

  .hero-progress-label {
    font-size: var(--fs-13);
  }
}

.hero-progress-track {
  position: relative;
  display: block;
  width: 100%;
  height: 3px;
  border-radius: var(--r-pill);
  background: rgb(63 38 48 / 0.16);
  overflow: hidden;
}

.hero-progress-fill {
  display: block;
  width: 100%;
  height: 100%;
  background: var(--c-primary);
  transform-origin: left center;
  animation: heroProgress 6500ms linear forwards;
}

.hero-stage.is-paused .hero-progress-fill {
  animation-play-state: paused;
}

@keyframes heroProgress {
  from {
    transform: scaleX(0);
  }
  to {
    transform: scaleX(1);
  }
}

@media (prefers-reduced-motion: reduce) {
  .hero-slide,
  .hero-slide-img,
  .hero-copy-enter-active,
  .hero-copy-leave-active {
    transition: none;
  }

  .hero-slide-img,
  .hero-headline,
  .hero-word {
    animation: none;
    transform: none;
    opacity: 1;
  }

  .hero-progress-fill {
    animation: none;
    transform: scaleX(1);
  }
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
