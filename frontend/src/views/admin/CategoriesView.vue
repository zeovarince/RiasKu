<script setup>
import { ref, computed, onMounted } from 'vue'
import AdminPageHeader from './AdminPageHeader.vue'
import AdminBadge from './AdminBadge.vue'
import AdminIcon from '@/components/admin/AdminIcon.vue'
import AppIcon from '@/components/AppIcon.vue'
import AppSkeleton from '@/components/AppSkeleton.vue'
import AppEmptyState from '@/components/AppEmptyState.vue'
import { adminService } from '@/services/adminService'

const categories = ref([])
const loading = ref(false)
const search = ref('')
const errorMessage = ref('')
const successMessage = ref('')

const showForm = ref(false)
const editingCategory = ref(null)
const formName = ref('')
const formIcon = ref('')
const formErrors = ref({})
const saving = ref(false)

const filteredCategories = computed(() => {
  if (!search.value.trim()) return categories.value
  const q = search.value.toLowerCase()
  return categories.value.filter(c =>
    (c.name && c.name.toLowerCase().includes(q)) ||
    (c.slug && c.slug.toLowerCase().includes(q))
  )
})

async function fetchCategories() {
  loading.value = true
  errorMessage.value = ''
  try {
    const res = await adminService.getCategories()
    categories.value = res.data.data || []
  } catch (err) {
    errorMessage.value = err.response?.data?.message || 'Gagal memuat daftar kategori.'
  } finally {
    loading.value = false
  }
}

function openAddForm() {
  editingCategory.value = null
  formName.value = ''
  formIcon.value = ''
  formErrors.value = {}
  showForm.value = true
}

function openEditForm(category) {
  editingCategory.value = category
  formName.value = category.name
  formIcon.value = category.icon || ''
  formErrors.value = {}
  showForm.value = true
}

function cancelForm() {
  showForm.value = false
  editingCategory.value = null
  formName.value = ''
  formIcon.value = ''
  formErrors.value = {}
}

async function saveCategory() {
  formErrors.value = {}
  errorMessage.value = ''
  successMessage.value = ''
  saving.value = true

  try {
    if (editingCategory.value) {
      await adminService.updateCategory(editingCategory.value.id, {
        name: formName.value,
        icon: formIcon.value || null,
      })
      successMessage.value = 'Kategori berhasil diperbarui.'
    } else {
      await adminService.createCategory({
        name: formName.value,
        icon: formIcon.value || null,
      })
      successMessage.value = 'Kategori berhasil ditambahkan.'
    }
    cancelForm()
    await fetchCategories()
  } catch (err) {
    if (err.response?.status === 422 && err.response?.data?.errors) {
      formErrors.value = err.response.data.errors
    } else {
      errorMessage.value = err.response?.data?.message || 'Gagal menyimpan kategori.'
    }
  } finally {
    saving.value = false
  }
}

async function deleteCategory(category) {
  errorMessage.value = ''
  successMessage.value = ''

  if (category.produks_count > 0) {
    errorMessage.value = `Kategori "${category.name}" tidak dapat dihapus karena masih memiliki ${category.produks_count} produk terkait.`
    return
  }

  if (!confirm(`Hapus kategori "${category.name}"?`)) {
    return
  }

  try {
    await adminService.deleteCategory(category.id)
    successMessage.value = `Kategori "${category.name}" berhasil dihapus.`
    await fetchCategories()
  } catch (err) {
    if (err.response?.status === 422) {
      const errDetail = err.response.data.errors?.kategori?.[0] || err.response.data.message
      errorMessage.value = errDetail || 'Kategori tidak dapat dihapus.'
    } else {
      errorMessage.value = err.response?.data?.message || 'Gagal menghapus kategori.'
    }
  }
}

onMounted(() => {
  fetchCategories()
})
</script>

<template>
  <section class="admin-page">
    <AdminPageHeader
      eyebrow="ADMIN / KATALOG / KATEGORI"
      title="Kategori"
      description="Pengelompokan produk untuk memudahkan pelanggan menemukan kebutuhan."
    >
      <template #actions>
        <button class="admin-btn admin-btn-primary" @click="openAddForm">
          <AdminIcon name="plus" :size="16" /> Tambah Kategori
        </button>
      </template>
    </AdminPageHeader>

    <!-- Global Alert Messages -->
    <div v-if="successMessage" class="admin-alert-banner success" role="status">
      <AdminIcon name="check" :size="18" />
      <span>{{ successMessage }}</span>
      <button type="button" class="admin-alert-close" aria-label="Tutup notifikasi" @click="successMessage = ''">
        <AppIcon name="x" :size="18" />
      </button>
    </div>

    <div v-if="errorMessage" class="admin-alert-banner danger" role="alert">
      <AdminIcon name="alert-triangle" :size="18" />
      <span>{{ errorMessage }}</span>
      <button type="button" class="admin-alert-close" aria-label="Tutup peringatan" @click="errorMessage = ''">
        <AppIcon name="x" :size="18" />
      </button>
    </div>

    <!-- Inline Add/Edit Form -->
    <article v-if="showForm" class="admin-panel admin-add-inline">
      <div class="admin-panel-heading">
        <h2>{{ editingCategory ? 'Ubah Nama Kategori' : 'Tambah Kategori Baru' }}</h2>
      </div>
      <form class="admin-category-form" @submit.prevent="saveCategory">
        <label class="admin-field">
          Nama Kategori <em>*</em>
          <input
            v-model="formName"
            placeholder="Contoh: Perawatan Bibir"
            :class="{ 'is-invalid': formErrors.name }"
            required
          />
          <small v-if="formErrors.name" class="admin-error-text">{{ formErrors.name[0] }}</small>
        </label>

        <div class="admin-form-actions">
          <button type="button" class="admin-btn admin-btn-outline" @click="cancelForm">
            Batal
          </button>
          <button type="submit" class="admin-btn admin-btn-primary" :disabled="saving">
            {{ saving ? 'Menyimpan...' : (editingCategory ? 'Simpan Perubahan' : 'Simpan Kategori') }}
          </button>
        </div>
      </form>
    </article>

    <!-- Categories Table -->
    <article class="admin-panel">
      <div class="admin-toolbar">
        <div class="admin-panel-title">
          <h2>Daftar Kategori</h2>
          <AdminBadge tone="neutral">{{ categories.length }} kategori</AdminBadge>
        </div>
        <label class="admin-search">
          <AdminIcon name="search" :size="16" />
          <input v-model="search" placeholder="Cari nama kategori..." />
        </label>
      </div>

      <AppSkeleton v-if="loading" variant="list" :count="4" />

      <AppEmptyState
        v-else-if="!filteredCategories.length"
        icon="layers"
        title="Kategori belum ditemukan"
        description="Coba ubah kata kunci pencarian atau tambah kategori produk baru."
      />

      <div v-else>
        <!-- Mobile Card List (< 768px) -->
        <div class="admin-mobile-cards">
          <article v-for="category in filteredCategories" :key="`m-${category.id}`" class="admin-mcard">
            <div class="admin-mcard-head">
              <div class="admin-category-name">
                <span class="admin-category-symbol">{{ (category.name || '').slice(0, 1) }}</span>
                <div>
                  <strong>{{ category.name }}</strong>
                  <span class="admin-text-muted">{{ category.slug }}</span>
                </div>
              </div>
              <AdminBadge :tone="category.produks_count > 0 ? 'green' : 'neutral'">
                {{ category.produks_count || 0 }} produk
              </AdminBadge>
            </div>
            <div class="admin-mcard-actions">
              <span class="admin-text-muted">
                Dibuat {{ new Date(category.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) }}
              </span>
              <div class="admin-row-actions">
                <button
                  type="button"
                  class="admin-icon-button"
                  title="Ubah Nama"
                  :aria-label="`Ubah kategori ${category.name}`"
                  @click="openEditForm(category)"
                >
                  <AdminIcon name="edit" :size="15" />
                </button>
                <button
                  type="button"
                  class="admin-icon-button danger"
                  title="Hapus Kategori"
                  :aria-label="`Hapus kategori ${category.name}`"
                  @click="deleteCategory(category)"
                >
                  <AdminIcon name="trash" :size="15" />
                </button>
              </div>
            </div>
          </article>
        </div>

        <!-- Desktop Table (>= 768px) -->
        <div class="admin-table-wrap admin-table-desktop">
          <table class="admin-table">
            <thead>
              <tr>
                <th>Nama Kategori</th>
                <th>Slug</th>
                <th>Jumlah Produk</th>
                <th>Tanggal Dibuat</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="category in filteredCategories" :key="category.id">
                <td>
                  <div class="admin-category-name">
                    <span class="admin-category-symbol">{{ (category.name || '').slice(0, 1) }}</span>
                    <strong>{{ category.name }}</strong>
                  </div>
                </td>
                <td><code>{{ category.slug }}</code></td>
                <td>
                  <AdminBadge :tone="category.produks_count > 0 ? 'green' : 'neutral'">
                    {{ category.produks_count || 0 }} produk
                  </AdminBadge>
                </td>
                <td>{{ new Date(category.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) }}</td>
                <td>
                  <div class="admin-row-actions">
                    <button
                      type="button"
                      class="admin-icon-button"
                      title="Ubah Nama"
                      :aria-label="`Ubah kategori ${category.name}`"
                      @click="openEditForm(category)"
                    >
                      <AdminIcon name="edit" :size="15" />
                    </button>
                    <button
                      type="button"
                      class="admin-icon-button danger"
                      title="Hapus Kategori"
                      :aria-label="`Hapus kategori ${category.name}`"
                      @click="deleteCategory(category)"
                    >
                      <AdminIcon name="trash" :size="15" />
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </article>
  </section>
</template>

<style scoped>
.admin-form-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s-2);
  justify-content: flex-end;
  margin-top: var(--s-2);
}

.admin-alert-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.is-invalid {
  border-color: var(--c-danger);
}
</style>
