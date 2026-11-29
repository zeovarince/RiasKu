<script setup>
import { ref, watch, onMounted } from 'vue'
import AdminPageHeader from './AdminPageHeader.vue'
import AdminBadge from './AdminBadge.vue'
import AdminIcon from '@/components/admin/AdminIcon.vue'
import AppIcon from '@/components/AppIcon.vue'
import AppSkeleton from '@/components/AppSkeleton.vue'
import AppEmptyState from '@/components/AppEmptyState.vue'
import { adminService } from '@/services/adminService'

const products = ref([])
const categories = ref([])
const loading = ref(false)
const message = ref('')
const messageType = ref('success')

// Filter state
const search = ref('')
const selectedCategory = ref('')
const selectedStockLabel = ref('')
const selectedActive = ref('')
const currentPage = ref(1)
const meta = ref({ current_page: 1, per_page: 15, total: 0, last_page: 1 })

async function fetchCategories() {
  try {
    const res = await adminService.getCategories()
    categories.value = res.data.data || []
  } catch (err) {
    console.error('Gagal mengambil kategori:', err)
  }
}

async function fetchProducts(page = 1) {
  loading.value = true
  currentPage.value = page
  try {
    const params = {
      page,
      per_page: 15,
    }
    if (search.value.trim()) params.search = search.value.trim()
    if (selectedCategory.value) params.kategori_id = selectedCategory.value
    if (selectedStockLabel.value === 'restock') {
      params.restock = 1
    } else if (selectedStockLabel.value) {
      params.stock_label = selectedStockLabel.value
    }
    if (selectedActive.value !== '') params.is_active = selectedActive.value

    const res = await adminService.getProducts(params)
    products.value = res.data.data || []
    if (res.data.meta) {
      meta.value = res.data.meta
    }
  } catch (err) {
    message.value = err.response?.data?.message || 'Gagal memuat daftar produk.'
    messageType.value = 'danger'
  } finally {
    loading.value = false
  }
}

async function toggleActive(product) {
  const newStatus = !product.is_active
  const actionText = newStatus ? 'mengaktifkan' : 'menonaktifkan'
  if (!confirm(`Yakin ingin ${actionText} produk "${product.name}"?`)) {
    return
  }

  try {
    await adminService.toggleProductStatus(product.id, newStatus)
    product.is_active = newStatus
    message.value = `Produk "${product.name}" berhasil ${newStatus ? 'diaktifkan' : 'dinonaktifkan'}.`
    messageType.value = 'success'
  } catch (err) {
    message.value = err.response?.data?.message || 'Gagal mengubah status produk.'
    messageType.value = 'danger'
  }
}

function getTone(label) {
  if (label === 'Tersedia') return 'green'
  if (label === 'Pre-Order') return 'gold'
  return 'rose'
}

let searchTimer = null
watch(search, () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    fetchProducts(1)
  }, 400)
})

watch([selectedCategory, selectedStockLabel, selectedActive], () => {
  fetchProducts(1)
})

onMounted(() => {
  fetchCategories()
  fetchProducts(1)
})
</script>

<template>
  <section class="admin-page">
    <AdminPageHeader
      eyebrow="ADMIN / KATALOG / PRODUK"
      title="Produk"
      description="Kelola katalog, harga, stok, varian, dan status produk toko RiasKu."
    >
      <template #actions>
        <RouterLink to="/admin/products/create" class="admin-btn admin-btn-primary">
          <AdminIcon name="plus" :size="16" /> Tambah Produk
        </RouterLink>
        <RouterLink to="/products" class="admin-btn admin-btn-outline">
          <AdminIcon name="external" :size="15" /> Lihat Toko
        </RouterLink>
      </template>
    </AdminPageHeader>

    <div v-if="message" :class="['admin-alert-banner', messageType]" role="status">
      <AdminIcon :name="messageType === 'success' ? 'check' : 'alert-triangle'" :size="18" />
      <span>{{ message }}</span>
      <button type="button" class="admin-alert-close" aria-label="Tutup notifikasi" @click="message = ''">
        <AppIcon name="x" :size="18" />
      </button>
    </div>

    <article class="admin-panel">
      <!-- Toolbar Filters -->
      <div class="admin-toolbar-expanded">
        <div class="admin-panel-title">
          <h2>Daftar Produk</h2>
          <AdminBadge tone="neutral">{{ meta.total }} produk</AdminBadge>
        </div>

        <div class="admin-filters-grid">
          <label class="admin-search">
            <AdminIcon name="search" :size="16" />
            <input v-model="search" placeholder="Cari nama, merek, atau SKU..." />
          </label>

          <select v-model="selectedCategory" class="admin-filter-select" aria-label="Filter kategori produk">
            <option value="">Semua Kategori</option>
            <option v-for="cat in categories" :key="cat.id" :value="cat.id">
              {{ cat.name }}
            </option>
          </select>

          <select v-model="selectedStockLabel" class="admin-filter-select" aria-label="Filter label stok">
            <option value="">Semua Label Stok</option>
            <option value="restock">Perlu Restock</option>
            <option value="Tersedia">Tersedia</option>
            <option value="Pre-Order">Pre-Order</option>
            <option value="Stok Habis">Stok Habis</option>
          </select>

          <select v-model="selectedActive" class="admin-filter-select" aria-label="Filter status aktif">
            <option value="">Semua Status</option>
            <option value="1">Aktif</option>
            <option value="0">Nonaktif</option>
          </select>
        </div>
      </div>

      <AppSkeleton v-if="loading" variant="list" :count="5" />

      <AppEmptyState
        v-else-if="!products.length"
        icon="package"
        title="Produk tidak ditemukan"
        description="Belum ada produk yang cocok dengan filter atau kata kunci pencarian."
      />

      <div v-else>
        <!-- Mobile Card List (< 768px) -->
        <div class="admin-mobile-cards">
          <article
            v-for="product in products"
            :key="`m-${product.id}`"
            class="admin-mcard"
            :class="{ 'row-inactive': !product.is_active }"
          >
            <div class="admin-mcard-head">
              <div class="admin-product-cell">
                <span class="admin-product-thumb">
                  <img
                    v-if="product.primary_foto?.image_url || (product.fotos && product.fotos[0]?.image_url)"
                    :src="product.primary_foto?.image_url || product.fotos[0]?.image_url"
                    :alt="product.name"
                    class="thumb-img"
                  />
                  <span v-else>R</span>
                </span>
                <div>
                  <strong>{{ product.name }}</strong>
                  <span class="admin-text-muted">{{ product.brand }} &bull; {{ product.sku || 'Tanpa SKU' }}</span>
                </div>
              </div>
              <AdminBadge :tone="getTone(product.stock_label)">
                {{ product.stock_label }}
              </AdminBadge>
            </div>

            <div class="admin-mcard-meta">
              <div>
                <span class="admin-mcard-label">Harga Eceran</span>
                <strong>Rp{{ Number(product.retail_price).toLocaleString('id-ID') }}</strong>
              </div>
              <div>
                <span class="admin-mcard-label">Harga Modal</span>
                <span>Rp{{ Number(product.base_price).toLocaleString('id-ID') }}</span>
              </div>
              <div>
                <span class="admin-mcard-label">Stok (min. {{ product.min_stock }})</span>
                <strong>{{ product.total_stock }} pcs</strong>
                <AdminBadge v-if="product.needs_restock" :tone="product.restock_status === 'Stok Habis' ? 'rose' : 'gold'" class="mcard-restock-badge">
                  {{ product.restock_status }}
                </AdminBadge>
              </div>
              <div>
                <span class="admin-mcard-label">Kategori / Pack</span>
                <span>{{ product.kategori?.name || '-' }}</span>
                <span v-if="product.pack_price" class="pack-qty">Pack: Rp{{ Number(product.pack_price).toLocaleString('id-ID') }} ({{ product.pack_quantity }} pcs)</span>
              </div>
            </div>

            <div class="admin-mcard-actions">
              <button
                type="button"
                class="admin-status-toggle"
                :class="{ active: product.is_active }"
                @click="toggleActive(product)"
              >
                <span class="toggle-dot"></span>
                {{ product.is_active ? 'Aktif' : 'Nonaktif' }}
              </button>
              <div class="admin-row-actions">
                <RouterLink
                  v-if="product.needs_restock"
                  :to="{ path: '/admin/inventory/incoming', query: { product_id: product.id } }"
                  class="admin-btn admin-btn-outline admin-btn-small"
                >
                  Restock
                </RouterLink>
                <RouterLink
                  :to="`/admin/products/${product.id}/edit`"
                  class="admin-icon-button"
                  title="Ubah Produk"
                  :aria-label="`Ubah produk ${product.name}`"
                >
                  <AdminIcon name="edit" :size="16" />
                </RouterLink>
              </div>
            </div>
          </article>
        </div>

        <!-- Desktop Products Table (>= 768px) -->
        <div class="admin-table-wrap admin-table-desktop">
          <table class="admin-table admin-products-table">
            <thead>
              <tr>
                <th>Produk</th>
                <th>Kategori</th>
                <th>Harga Modal</th>
                <th>Harga Eceran</th>
                <th>Harga Pack</th>
                <th>Stok</th>
                <th>Restock</th>
                <th>Label Stok</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="product in products" :key="product.id" :class="{ 'row-inactive': !product.is_active }">
                <td>
                  <div class="admin-product-cell">
                    <span class="admin-product-thumb">
                      <img
                        v-if="product.primary_foto?.image_url || (product.fotos && product.fotos[0]?.image_url)"
                        :src="product.primary_foto?.image_url || product.fotos[0]?.image_url"
                        :alt="product.name"
                        class="thumb-img"
                      />
                      <span v-else>R</span>
                    </span>
                    <span>
                      <strong>{{ product.name }}</strong>
                      <small>{{ product.brand }} &bull; {{ product.sku || 'Tanpa SKU' }}</small>
                    </span>
                  </div>
                </td>
                <td>{{ product.kategori?.name || '-' }}</td>
                <td>Rp{{ Number(product.base_price).toLocaleString('id-ID') }}</td>
                <td>
                  <strong>Rp{{ Number(product.retail_price).toLocaleString('id-ID') }}</strong>
                </td>
                <td>
                  <span v-if="product.pack_price">
                    Rp{{ Number(product.pack_price).toLocaleString('id-ID') }}
                    <small class="pack-qty">({{ product.pack_quantity }} pcs)</small>
                  </span>
                  <span v-else class="text-muted">-</span>
                </td>
                <td>{{ product.total_stock }} pcs <small class="pack-qty">min. {{ product.min_stock }} pcs</small></td>
                <td>
                  <AdminBadge v-if="product.needs_restock" :tone="product.restock_status === 'Stok Habis' ? 'rose' : 'gold'">
                    {{ product.restock_status }}
                  </AdminBadge>
                  <span v-else class="text-muted">Aman</span>
                </td>
                <td>
                  <AdminBadge :tone="getTone(product.stock_label)">
                    {{ product.stock_label }}
                  </AdminBadge>
                  <small v-if="product.stock_label === 'Pre-Order' && product.preorder_estimate_days" class="pack-qty">
                    Est. {{ product.preorder_estimate_days }} hari
                  </small>
                </td>
                <td>
                  <button
                    type="button"
                    class="admin-status-toggle"
                    :class="{ active: product.is_active }"
                    :title="product.is_active ? 'Klik untuk nonaktifkan' : 'Klik untuk aktifkan'"
                    @click="toggleActive(product)"
                  >
                    <span class="toggle-dot"></span>
                    {{ product.is_active ? 'Aktif' : 'Nonaktif' }}
                  </button>
                </td>
                <td>
                  <div class="admin-row-actions">
                    <RouterLink
                      :to="`/admin/products/${product.id}/edit`"
                      class="admin-icon-button"
                      title="Ubah Produk"
                      :aria-label="`Ubah produk ${product.name}`"
                    >
                      <AdminIcon name="edit" :size="15" />
                    </RouterLink>
                    <RouterLink
                      v-if="product.needs_restock"
                      :to="{ path: '/admin/inventory/incoming', query: { product_id: product.id } }"
                      class="admin-mini-link"
                      title="Catat barang masuk untuk produk ini"
                      :aria-label="`Restock produk ${product.name}`"
                    >
                      Restock
                    </RouterLink>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Pagination Footer -->
      <div class="admin-table-foot">
        <span>Menampilkan {{ products.length }} dari {{ meta.total }} produk</span>
        <div class="admin-pagination">
          <button
            type="button"
            aria-label="Halaman sebelumnya"
            :disabled="meta.current_page <= 1"
            @click="fetchProducts(meta.current_page - 1)"
          >
            <AppIcon name="chevron-left" :size="16" />
          </button>
          <span class="pagination-page">{{ meta.current_page }} / {{ meta.last_page || 1 }}</span>
          <button
            type="button"
            aria-label="Halaman berikutnya"
            :disabled="meta.current_page >= meta.last_page"
            @click="fetchProducts(meta.current_page + 1)"
          >
            <AppIcon name="chevron-right" :size="16" />
          </button>
        </div>
      </div>
    </article>
  </section>
</template>

<style scoped>
.admin-toolbar-expanded {
  display: flex;
  flex-direction: column;
  gap: var(--s-4);
  margin-bottom: var(--s-4);
}

.admin-filters-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--s-3);
}

@media (min-width: 768px) {
  .admin-filters-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 1024px) {
  .admin-filters-grid {
    grid-template-columns: 2fr 1fr 1fr 1fr;
  }
}

.thumb-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.row-inactive {
  opacity: 0.72;
  background-color: var(--c-surface-2);
}

.pack-qty {
  display: block;
  font-size: var(--fs-12);
  color: var(--c-text-2);
}

.mcard-restock-badge {
  margin-top: 4px;
}

.admin-status-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 36px;
  padding: 0 var(--s-3);
  border-radius: var(--r-pill);
  font-size: var(--fs-13);
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  border: 1px solid var(--c-border);
  background-color: var(--c-surface-2);
  color: var(--c-text-2);
  transition: background-color var(--dur-1) var(--ease), color var(--dur-1) var(--ease);
}

.admin-status-toggle.active {
  background-color: var(--c-success-soft);
  color: var(--c-success);
  border-color: color-mix(in srgb, var(--c-success) 30%, transparent);
}

.admin-status-toggle:focus-visible {
  outline: 2px solid var(--c-primary);
  outline-offset: 2px;
}

.toggle-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background-color: currentColor;
}

.admin-alert-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
</style>
