<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppBottomSheet from '@/components/AppBottomSheet.vue'
import AppEmptyState from '@/components/AppEmptyState.vue'
import AppErrorState from '@/components/AppErrorState.vue'
import AppIcon from '@/components/AppIcon.vue'
import AppSkeleton from '@/components/AppSkeleton.vue'
import ProductCard from '@/components/ProductCard.vue'
import { getCategories, getProductsPaginated } from '@/services/productService'

const route = useRoute()
const router = useRouter()
const products = ref([])
const categories = ref([])
const loading = ref(true)
const error = ref('')
const search = ref(String(route.query.q || ''))
const selectedCategory = ref(String(route.query.category || 'all'))
const selectedStockLabel = ref(String(route.query.stock_label || 'all'))
const sortBy = ref(String(route.query.sort || 'recommended'))
const currentPage = ref(Math.max(1, Number(route.query.page) || 1))
const pageSize = 12
const paginationMeta = ref({ current_page: 1, last_page: 1, per_page: pageSize, total: 0 })

// State bottom sheet filter & urutkan di HP
const filterSheetOpen = ref(false)
const draftCategory = ref('all')
const draftStockLabel = ref('all')
const draftSortBy = ref('recommended')

let requestSeq = 0
let searchDebounceTimer = null

const stockOptions = [
  { value: 'all', label: 'Semua Status' },
  { value: 'Tersedia', label: 'Tersedia' },
  { value: 'Pre-Order', label: 'Pre-Order' },
  { value: 'Stok Habis', label: 'Stok Habis' },
]

const sortOptions = [
  { value: 'recommended', label: 'Rekomendasi' },
  { value: 'best_seller', label: 'Terlaris (Best Seller)' },
  { value: 'price-asc', label: 'Harga terendah' },
  { value: 'price-desc', label: 'Harga tertinggi' },
  { value: 'rating', label: 'Rating tertinggi' },
  { value: 'name', label: 'Nama A–Z' },
]

const categoryOptions = computed(() => [
  { slug: 'all', name: 'Semua' },
  ...categories.value,
])

const totalPages = computed(() => Math.max(1, Number(paginationMeta.value.last_page) || 1))
const totalProducts = computed(() => Number(paginationMeta.value.total) || 0)

const activeFilterCount = computed(() => {
  let count = 0
  if (selectedCategory.value !== 'all') count++
  if (selectedStockLabel.value !== 'all') count++
  if (sortBy.value !== 'recommended') count++
  return count
})

const hasAnyFilter = computed(() => {
  return Boolean(search.value.trim()) || activeFilterCount.value > 0
})

function buildQueryParams() {
  return {
    ...(search.value.trim() ? { q: search.value.trim() } : {}),
    ...(selectedCategory.value !== 'all' ? { category: selectedCategory.value } : {}),
    ...(selectedStockLabel.value !== 'all' ? { stock_label: selectedStockLabel.value } : {}),
    ...(sortBy.value !== 'recommended' ? { sort: sortBy.value } : {}),
    ...(currentPage.value > 1 ? { page: String(currentPage.value) } : {}),
  }
}

async function fetchProducts() {
  const seq = ++requestSeq
  loading.value = true
  error.value = ''

  try {
    const { items, meta } = await getProductsPaginated({
      q: search.value.trim() || undefined,
      category: selectedCategory.value !== 'all' ? selectedCategory.value : undefined,
      stock_label: selectedStockLabel.value !== 'all' ? selectedStockLabel.value : undefined,
      sort: sortBy.value,
      page: currentPage.value,
      per_page: pageSize,
    })

    if (seq !== requestSeq) return
    products.value = items
    paginationMeta.value = meta
    if (meta.current_page !== currentPage.value) {
      currentPage.value = meta.current_page
    }
  } catch (err) {
    if (seq !== requestSeq) return
    error.value = err.response?.data?.message || err.message || 'Produk belum dapat dimuat. Periksa koneksi dan coba lagi.'
  } finally {
    if (seq === requestSeq) {
      loading.value = false
    }
  }
}

async function loadInitialCatalog() {
  try {
    const [categoryRows] = await Promise.all([
      getCategories(),
      fetchProducts(),
    ])
    categories.value = categoryRows
  } catch (err) {
    if (!error.value) {
      error.value = err.message || 'Kategori belum dapat dimuat.'
    }
  }
}

function syncUrlAndFetch(resetPage = false) {
  if (resetPage) currentPage.value = 1
  router.replace({ name: 'products', query: buildQueryParams() })
  fetchProducts()
}

function submitSearch() {
  if (searchDebounceTimer) clearTimeout(searchDebounceTimer)
  syncUrlAndFetch(true)
}

function selectCategory(slug) {
  selectedCategory.value = slug
  syncUrlAndFetch(true)
}

function selectStockLabel(label) {
  selectedStockLabel.value = label
  syncUrlAndFetch(true)
}

function handleSortChange() {
  syncUrlAndFetch(true)
}

function goToPage(page) {
  if (page < 1 || page > totalPages.value || page === currentPage.value) return
  currentPage.value = page
  syncUrlAndFetch(false)
}

function clearFilters() {
  if (searchDebounceTimer) clearTimeout(searchDebounceTimer)
  search.value = ''
  selectedCategory.value = 'all'
  selectedStockLabel.value = 'all'
  sortBy.value = 'recommended'
  currentPage.value = 1
  router.replace({ name: 'products' })
  fetchProducts()
}

function openFilterSheet() {
  draftCategory.value = selectedCategory.value
  draftStockLabel.value = selectedStockLabel.value
  draftSortBy.value = sortBy.value
  filterSheetOpen.value = true
}

function applyFilterSheet() {
  selectedCategory.value = draftCategory.value
  selectedStockLabel.value = draftStockLabel.value
  sortBy.value = draftSortBy.value
  filterSheetOpen.value = false
  syncUrlAndFetch(true)
}

function resetFilterSheet() {
  draftCategory.value = 'all'
  draftStockLabel.value = 'all'
  draftSortBy.value = 'recommended'
}

watch(search, () => {
  if (searchDebounceTimer) clearTimeout(searchDebounceTimer)
  searchDebounceTimer = setTimeout(() => {
    syncUrlAndFetch(true)
  }, 300)
})

watch(() => route.query, (query) => {
  const nextQ = String(query.q || '')
  const nextCat = String(query.category || 'all')
  const nextStock = String(query.stock_label || 'all')
  const nextSort = String(query.sort || 'recommended')
  const nextPage = Math.max(1, Number(query.page) || 1)

  const changed = nextQ !== search.value
    || nextCat !== selectedCategory.value
    || nextStock !== selectedStockLabel.value
    || nextSort !== sortBy.value
    || nextPage !== currentPage.value

  if (changed) {
    search.value = nextQ
    selectedCategory.value = nextCat
    selectedStockLabel.value = nextStock
    sortBy.value = nextSort
    currentPage.value = nextPage
    fetchProducts()
  }
})

onMounted(loadInitialCatalog)
onBeforeUnmount(() => {
  if (searchDebounceTimer) clearTimeout(searchDebounceTimer)
})
</script>

<template>
  <section class="page-container inner-page catalog-page">
    <!-- Judul ringkas tanpa eyebrow -->
    <div class="catalog-heading">
      <h1 class="page-title">Katalog</h1>
      <span v-if="!loading" class="catalog-count tabular-nums">{{ totalProducts }} produk</span>
    </div>

    <!-- Bar pencarian, filter, urutkan (ringkas & sticky di HP) -->
    <div class="catalog-sticky-bar">
      <form class="catalog-toolbar" @submit.prevent="submitSearch">
        <label class="catalog-search-box">
          <AppIcon name="search" :size="18" class="search-icon" />
          <input
            v-model="search"
            type="search"
            placeholder="Cari produk rias…"
            aria-label="Cari produk"
            enterkeyhint="search"
          />
          <button
            v-if="search"
            type="button"
            class="search-clear-icon"
            aria-label="Hapus pencarian"
            @click="search = ''"
          >
            <AppIcon name="x" :size="16" />
          </button>
        </label>

        <!-- Kontrol HP (< 1024px) -->
        <div class="mobile-filter-triggers">
          <button
            type="button"
            class="filter-pill trigger-pill"
            :class="{ active: activeFilterCount > 0 }"
            @click="openFilterSheet"
          >
            <AppIcon name="sliders" :size="16" />
            <span>Filter &amp; Urutkan</span>
            <span v-if="activeFilterCount > 0" class="filter-badge tabular-nums">{{ activeFilterCount }}</span>
          </button>
        </div>

        <!-- Kontrol Desktop (>= 1024px) -->
        <div class="desktop-filter-controls">
          <label class="catalog-sort-label">
            <span>Urutkan</span>
            <select v-model="sortBy" class="form-control sort-select" aria-label="Urutkan produk" @change="handleSortChange">
              <option v-for="opt in sortOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
            </select>
          </label>
          <button class="button button-primary" type="submit">Cari</button>
        </div>
      </form>

      <!-- Chip kategori horizontal (1 baris scroll di HP, memastikan kartu pertama tampil di layar pertama) -->
      <div class="catalog-category-scroll" aria-label="Filter kategori">
        <button
          v-for="category in categoryOptions"
          :key="category.slug"
          type="button"
          class="filter-pill"
          :class="{ active: selectedCategory === category.slug }"
          @click="selectCategory(category.slug)"
        >
          {{ category.name }}
        </button>
        <button
          v-if="hasAnyFilter"
          type="button"
          class="text-button reset-chip-btn"
          @click="clearFilters"
        >
          Reset
        </button>
      </div>

      <!-- Baris status stok khusus desktop (>= 1024px; di HP masuk bottom sheet agar ringkas) -->
      <div class="catalog-stock-desktop" aria-label="Filter status stok">
        <span class="stock-filter-label">Status stok:</span>
        <button
          v-for="opt in stockOptions"
          :key="opt.value"
          type="button"
          class="filter-pill"
          :class="{ active: selectedStockLabel === opt.value }"
          @click="selectStockLabel(opt.value)"
        >
          {{ opt.label }}
        </button>
      </div>
    </div>

    <!-- Hasil Katalog -->
    <AppSkeleton v-if="loading" variant="card-grid" :count="6" />
    <AppErrorState
      v-else-if="error"
      title="Belum dapat memuat katalog"
      :message="error"
      @retry="fetchProducts"
    />
    <AppEmptyState
      v-else-if="products.length === 0"
      icon="search"
      title="Produk tidak ditemukan"
      description="Coba kata kunci, kategori, atau status stok yang berbeda."
      action-label="Lihat semua produk"
      @action="clearFilters"
    />

    <template v-else>
      <div class="product-grid catalog-grid">
        <ProductCard v-for="product in products" :key="product.id" :product="product" />
      </div>

      <nav v-if="totalPages > 1" class="catalog-pagination" aria-label="Halaman katalog">
        <button
          type="button"
          class="button button-outline button-sm"
          :disabled="currentPage === 1"
          @click="goToPage(currentPage - 1)"
        >
          <AppIcon name="chevron-left" :size="16" />
          <span>Sebelumnya</span>
        </button>
        <span class="pagination-status tabular-nums">Halaman {{ currentPage }} dari {{ totalPages }}</span>
        <button
          type="button"
          class="button button-outline button-sm"
          :disabled="currentPage === totalPages"
          @click="goToPage(currentPage + 1)"
        >
          <span>Berikutnya</span>
          <AppIcon name="chevron-right" :size="16" />
        </button>
      </nav>
    </template>

    <!-- Bottom Sheet Filter & Urutkan di HP -->
    <AppBottomSheet
      :open="filterSheetOpen"
      title="Filter &amp; Urutkan"
      @close="filterSheetOpen = false"
    >
      <div class="sheet-sections">
        <div class="sheet-section">
          <h3>Urutkan</h3>
          <div class="sheet-chip-grid">
            <button
              v-for="opt in sortOptions"
              :key="opt.value"
              type="button"
              class="filter-pill"
              :class="{ active: draftSortBy === opt.value }"
              @click="draftSortBy = opt.value"
            >
              {{ opt.label }}
            </button>
          </div>
        </div>

        <div class="sheet-section">
          <h3>Status Stok</h3>
          <div class="sheet-chip-grid">
            <button
              v-for="opt in stockOptions"
              :key="opt.value"
              type="button"
              class="filter-pill"
              :class="{ active: draftStockLabel === opt.value }"
              @click="draftStockLabel = opt.value"
            >
              {{ opt.label }}
            </button>
          </div>
        </div>

        <div class="sheet-section">
          <h3>Kategori</h3>
          <div class="sheet-chip-grid">
            <button
              v-for="category in categoryOptions"
              :key="category.slug"
              type="button"
              class="filter-pill"
              :class="{ active: draftCategory === category.slug }"
              @click="draftCategory = category.slug"
            >
              {{ category.name }}
            </button>
          </div>
        </div>
      </div>

      <template #footer>
        <button type="button" class="button button-outline sheet-btn" @click="resetFilterSheet">
          Reset
        </button>
        <button type="button" class="button button-primary sheet-btn" @click="applyFilterSheet">
          Terapkan
        </button>
      </template>
    </AppBottomSheet>
  </section>
</template>

<style scoped>
.catalog-page {
  padding-top: var(--s-3);
}

@media (min-width: 768px) {
  .catalog-page {
    padding-top: var(--s-6);
  }
}

.catalog-heading {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--s-3);
  margin-bottom: var(--s-3);
}

.catalog-heading .page-title {
  margin: 0;
}

.catalog-count {
  font-size: var(--fs-13);
  font-weight: 600;
  color: var(--c-text-2);
  white-space: nowrap;
}

.catalog-sticky-bar {
  display: flex;
  flex-direction: column;
  gap: var(--s-2);
  margin-bottom: var(--s-4);
}

.catalog-toolbar {
  display: flex;
  align-items: center;
  gap: var(--s-2);
}

.catalog-search-box {
  flex: 1 1 auto;
  min-width: 0;
  min-height: var(--tap);
  display: flex;
  align-items: center;
  gap: var(--s-2);
  padding: 0 var(--s-3);
  border: 1px solid var(--c-border);
  border-radius: var(--r-pill);
  background: var(--c-surface);
}

.catalog-search-box:focus-within {
  border-color: var(--c-primary);
  box-shadow: 0 0 0 3px rgb(156 74 99 / 0.14);
}

.search-icon {
  color: var(--c-primary);
  flex: 0 0 auto;
}

.catalog-search-box input {
  width: 100%;
  min-width: 0;
  border: 0;
  outline: none;
  background: transparent;
  font-size: var(--fs-16);
  color: var(--c-text);
}

.catalog-search-box input::placeholder {
  color: var(--c-text-3);
}

.search-clear-icon {
  width: 32px;
  height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: var(--r-pill);
  background: transparent;
  color: var(--c-text-2);
}

.mobile-filter-triggers {
  display: flex;
  align-items: center;
  flex: 0 0 auto;
}

.trigger-pill {
  padding-left: var(--s-3);
  padding-right: var(--s-3);
}

.filter-badge {
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  display: inline-grid;
  place-items: center;
  border-radius: var(--r-pill);
  background: var(--c-surface);
  color: var(--c-primary);
  font-size: var(--fs-12);
  font-weight: 700;
}

.desktop-filter-controls,
.catalog-stock-desktop {
  display: none;
}

.catalog-category-scroll {
  display: flex;
  align-items: center;
  gap: var(--s-2);
  overflow-x: auto;
  scrollbar-width: none;
  padding: 2px 0;
}

.catalog-category-scroll::-webkit-scrollbar {
  display: none;
}

.reset-chip-btn {
  flex: 0 0 auto;
}

@media (min-width: 1024px) {
  .catalog-sticky-bar {
    gap: var(--s-3);
    margin-bottom: var(--s-6);
  }

  .mobile-filter-triggers {
    display: none;
  }

  .desktop-filter-controls {
    display: flex;
    align-items: center;
    gap: var(--s-3);
    flex: 0 0 auto;
  }

  .catalog-sort-label {
    display: flex;
    align-items: center;
    gap: var(--s-2);
    font-size: var(--fs-14);
    font-weight: 600;
    color: var(--c-text-2);
    white-space: nowrap;
  }

  .sort-select {
    width: auto;
    min-width: 200px;
  }

  .catalog-category-scroll {
    flex-wrap: wrap;
    overflow-x: visible;
  }

  .catalog-stock-desktop {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--s-2);
  }

  .stock-filter-label {
    font-size: var(--fs-14);
    font-weight: 600;
    color: var(--c-text-2);
    margin-right: var(--s-1);
  }
}

.catalog-pagination {
  margin-top: var(--s-8);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: var(--s-3);
}

.pagination-status {
  font-size: var(--fs-14);
  font-weight: 600;
  color: var(--c-text-2);
}

/* Sheet Filter Content */
.sheet-sections {
  display: flex;
  flex-direction: column;
  gap: var(--s-5);
}

.sheet-section h3 {
  margin: 0 0 var(--s-2);
  font-size: var(--fs-14);
  font-weight: 700;
  color: var(--c-text-2);
}

.sheet-chip-grid {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s-2);
}

.sheet-btn {
  flex: 1 1 0;
}
</style>
