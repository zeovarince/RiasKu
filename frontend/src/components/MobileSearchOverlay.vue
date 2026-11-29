<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import { useUiStore } from '@/stores/ui'
import { getCategories } from '@/services/productService'

const HISTORY_KEY = 'riasku_recent_searches'
const ui = useUiStore()
const router = useRouter()

const query = ref('')
const inputRef = ref(null)
const categories = ref([])
const recentSearches = ref([])

function loadHistory() {
  try {
    const raw = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]')
    recentSearches.value = Array.isArray(raw) ? raw.slice(0, 6) : []
  } catch {
    recentSearches.value = []
  }
}

function saveSearchTerm(term) {
  const clean = term.trim()
  if (!clean) return
  const next = [clean, ...recentSearches.value.filter((item) => item.toLowerCase() !== clean.toLowerCase())].slice(0, 6)
  recentSearches.value = next
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next))
  } catch {
    // Ignore storage error
  }
}

function clearHistory() {
  recentSearches.value = []
  try {
    localStorage.removeItem(HISTORY_KEY)
  } catch {
    // Ignore storage error
  }
}

function submitQuery(term = query.value) {
  const clean = String(term || '').trim()
  if (!clean) return
  saveSearchTerm(clean)
  ui.closeSearchOverlay()
  router.push({ name: 'products', query: { q: clean } })
}

function selectCategory(slug) {
  ui.closeSearchOverlay()
  router.push({ name: 'products', query: { category: slug } })
}

function onKeydown(event) {
  if (event.key === 'Escape' && ui.searchOverlayOpen) {
    ui.closeSearchOverlay()
  }
}

watch(
  () => ui.searchOverlayOpen,
  async (open) => {
    if (typeof document !== 'undefined') {
      document.body.style.overflow = open ? 'hidden' : ''
    }
    if (open) {
      loadHistory()
      window.addEventListener('keydown', onKeydown)
      if (!categories.value.length) {
        getCategories().then((rows) => { categories.value = rows }).catch(() => {})
      }
      await nextTick()
      inputRef.value?.focus()
    } else {
      window.removeEventListener('keydown', onKeydown)
    }
  },
)

onMounted(loadHistory)
onBeforeUnmount(() => {
  if (typeof document !== 'undefined') {
    document.body.style.overflow = ''
  }
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <Teleport to="body">
    <Transition name="overlay-fade">
      <div
        v-if="ui.searchOverlayOpen"
        class="search-overlay"
        role="dialog"
        aria-modal="true"
        aria-label="Pencarian produk RiasKu"
      >
        <div class="search-overlay-head">
          <form class="search-overlay-form" @submit.prevent="submitQuery()">
            <span class="search-overlay-icon" aria-hidden="true">
              <AppIcon name="search" :size="20" />
            </span>
            <input
              ref="inputRef"
              v-model="query"
              type="search"
              placeholder="Cari cushion, lip oil, rias..."
              aria-label="Cari produk RiasKu"
              enterkeyhint="search"
            />
            <button
              v-if="query"
              type="button"
              class="search-clear-btn"
              aria-label="Hapus kata kunci"
              @click="query = ''; inputRef?.focus()"
            >
              <AppIcon name="x" :size="18" />
            </button>
          </form>
          <button
            type="button"
            class="search-close-btn"
            aria-label="Tutup pencarian"
            @click="ui.closeSearchOverlay()"
          >
            Batal
          </button>
        </div>

        <div class="search-overlay-body">
          <div v-if="recentSearches.length" class="search-section">
            <div class="search-section-head">
              <h2>Pencarian terakhir</h2>
              <button type="button" class="text-button" @click="clearHistory">Hapus</button>
            </div>
            <div class="search-chip-list">
              <button
                v-for="term in recentSearches"
                :key="term"
                type="button"
                class="filter-pill"
                @click="submitQuery(term)"
              >
                <AppIcon name="clock" :size="15" />
                <span>{{ term }}</span>
              </button>
            </div>
          </div>

          <div class="search-section">
            <div class="search-section-head">
              <h2>Kategori populer</h2>
            </div>
            <div class="search-chip-list">
              <button
                v-for="cat in categories"
                :key="cat.slug"
                type="button"
                class="filter-pill"
                @click="selectCategory(cat.slug)"
              >
                <AppIcon :name="cat.icon || 'grid'" :size="16" />
                <span>{{ cat.name }}</span>
              </button>
              <button
                type="button"
                class="filter-pill"
                @click="ui.closeSearchOverlay(); router.push('/products')"
              >
                <AppIcon name="grid" :size="16" />
                <span>Lihat semua katalog</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.search-overlay {
  position: fixed;
  inset: 0;
  z-index: 1300;
  display: flex;
  flex-direction: column;
  background: var(--c-bg);
  color: var(--c-text);
  overscroll-behavior: contain;
}

.search-overlay-head {
  display: flex;
  align-items: center;
  gap: var(--s-2);
  padding: var(--s-2) var(--s-3);
  border-bottom: 1px solid var(--c-border);
  background: var(--c-surface);
}

.search-overlay-form {
  flex: 1 1 auto;
  min-width: 0;
  min-height: var(--tap);
  display: flex;
  align-items: center;
  gap: var(--s-2);
  padding: 0 var(--s-3);
  border: 1px solid var(--c-border);
  border-radius: var(--r-pill);
  background: var(--c-bg);
}

.search-overlay-form:focus-within {
  border-color: var(--c-primary);
  box-shadow: 0 0 0 3px rgb(156 74 99 / 0.14);
}

.search-overlay-icon {
  color: var(--c-primary);
  display: inline-flex;
}

.search-overlay-form input {
  flex: 1 1 auto;
  min-width: 0;
  border: 0;
  outline: none;
  background: transparent;
  font-size: var(--fs-16);
  color: var(--c-text);
}

.search-overlay-form input::placeholder {
  color: var(--c-text-3);
}

.search-clear-btn {
  width: 36px;
  height: 36px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: var(--r-pill);
  background: transparent;
  color: var(--c-text-2);
}

.search-close-btn {
  min-height: var(--tap);
  padding: 0 var(--s-3);
  border: 0;
  background: transparent;
  color: var(--c-primary);
  font-size: var(--fs-14);
  font-weight: 700;
}

.search-overlay-body {
  flex: 1 1 auto;
  overflow-y: auto;
  padding: var(--s-5) var(--s-4);
  display: flex;
  flex-direction: column;
  gap: var(--s-6);
}

.search-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: var(--s-3);
}

.search-section-head h2 {
  margin: 0;
  font-size: var(--fs-16);
  font-weight: 700;
  color: var(--c-text);
}

.search-chip-list {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s-2);
}

.overlay-fade-enter-active,
.overlay-fade-leave-active {
  transition: opacity var(--dur-1) var(--ease);
}

.overlay-fade-enter-from,
.overlay-fade-leave-to {
  opacity: 0;
}
</style>

