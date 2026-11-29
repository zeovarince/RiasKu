<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AdminPageHeader from './AdminPageHeader.vue'
import AdminIcon from '@/components/admin/AdminIcon.vue'
import AppIcon from '@/components/AppIcon.vue'
import AppSkeleton from '@/components/AppSkeleton.vue'
import BarcodeScannerModal from '@/components/admin/BarcodeScannerModal.vue'
import { adminService } from '@/services/adminService'
import { useHardwareBarcodeScanner } from '@/composables/useHardwareBarcodeScanner'
import { useCameraBarcodeScanner } from '@/composables/useCameraBarcodeScanner'
import { generateRandomSkuSuffix, generateSkuFromName } from '@/utils/skuGenerator'

const route = useRoute()
const router = useRouter()

const isEdit = computed(() => Boolean(route.params.id))
const productId = computed(() => route.params.id)

const categories = ref([])
const loading = ref(false)
const saving = ref(false)
const globalError = ref('')
const serverWarnings = ref([])
const errors = ref({})

// Form state
const form = ref({
  name: '',
  kategori_id: '',
  brand: '',
  sku: '',
  barcode: '',
  weight_grams: 50,
  base_price: '',
  retail_price: '',
  is_pack: false,
  pack_quantity: '',
  pack_price: '',
  is_preorder: false,
  preorder_estimate_days: '',
  short_ingredients: '',
  bpom_number: '',
  description: '',
  is_active: true,
  min_stock: 5,
  initial_stock: 0,
})

// Auto-SKU & Barcode Scanner state
const skuManuallyEdited = ref(false)
const cameraScannerOpen = ref(false)
const hardwareScannerEnabled = ref(true)
const barcodeLookingUp = ref(false)
const barcodeStatus = ref(null) // null | { tone, title, detail, source }
const existingBarcodeProduct = ref(null)
const externalPreviewUrl = ref('')
const detectedBpomInfo = ref(null) // null | { number, url }
const bpomCopied = ref(false)
const quickPhotoBarcodeInputRef = ref(null)
const decodingBarcodePhoto = ref(false)
const barcodeFlash = ref(false)

const { decodeImageFile } = useCameraBarcodeScanner()

watch(
  () => form.value.name,
  (newName) => {
    if (!isEdit.value && !skuManuallyEdited.value) {
      form.value.sku = generateSkuFromName(newName)
    }
  },
)

function handleSkuManualInput() {
  if (!form.value.sku.trim()) {
    skuManuallyEdited.value = false
    return
  }
  skuManuallyEdited.value = true
}

function regenerateSkuFromName() {
  if (!form.value.name.trim()) {
    globalError.value = 'Isi Nama Produk terlebih dahulu agar SKU dapat digenerate otomatis.'
    return
  }
  const baseCandidate = generateSkuFromName(form.value.name)
  const nextSku =
    form.value.sku === baseCandidate
      ? generateSkuFromName(form.value.name, generateRandomSkuSuffix())
      : baseCandidate
  form.value.sku = nextSku
  skuManuallyEdited.value = false
}

function triggerBarcodeFlash() {
  barcodeFlash.value = true
  window.setTimeout(() => {
    barcodeFlash.value = false
  }, 900)
}

async function copyDetectedBpom() {
  if (!detectedBpomInfo.value?.number) return
  try {
    await navigator.clipboard.writeText(detectedBpomInfo.value.number)
    bpomCopied.value = true
    window.setTimeout(() => {
      bpomCopied.value = false
    }, 1800)
  } catch {
    bpomCopied.value = false
  }
}

async function handleBarcodeDetected(rawCode, source = 'manual') {
  const code = String(rawCode || '').trim()
  if (!code) return

  form.value.barcode = code
  existingBarcodeProduct.value = null
  externalPreviewUrl.value = ''
  detectedBpomInfo.value = null
  bpomCopied.value = false
  barcodeLookingUp.value = true
  barcodeStatus.value = null
  triggerBarcodeFlash()

  const sourceLabel =
    source === 'camera'
      ? 'Kamera'
      : source === 'photo'
        ? 'Foto Barcode'
        : source === 'hardware'
          ? 'Scanner USB/Bluetooth'
          : 'Input Manual'

  const providerLabelMap = {
    open_beauty_facts: 'Open Beauty Facts',
    open_products_facts: 'Open Products Facts',
    upcitemdb: 'UPCitemdb',
  }

  try {
    const res = await adminService.lookupProductByBarcode(code)
    const data = res.data?.data || {}

    if (data.status === 'existing_local' && data.product) {
      existingBarcodeProduct.value = data.product
      barcodeStatus.value = {
        tone: 'warning',
        title: `Produk sudah terdaftar (${sourceLabel})`,
        detail: `Kode "${code}" cocok dengan produk "${data.product.name}". Anda bisa langsung menambah stok masuk atau mengubah detail produknya.`,
      }
      return
    }

    if (data.status === 'bpom_detected' && data.bpom_number) {
      form.value.bpom_number = data.bpom_number
      form.value.barcode = ''
      detectedBpomInfo.value = {
        number: data.bpom_number,
        url: data.cekbpom_url || 'https://cekbpom.pom.go.id/',
      }
      barcodeStatus.value = {
        tone: 'info',
        title: `QR BPOM Terdeteksi: ${data.bpom_number} (${sourceLabel})`,
        detail:
          'Kolom Nomor BPOM sudah terisi otomatis. Anda dapat menyalin nomor ini ke Cek BPOM RI untuk melihat nama/merek resmi, atau scan barcode garis 1D (899...) di kemasan untuk mencoba isi otomatis nama & merek.',
      }
      return
    }

    if (data.status === 'external_found' && data.suggestion) {
      const s = data.suggestion
      const providerLabel = providerLabelMap[data.source] || 'database produk eksternal'
      if (s.name) form.value.name = s.name
      if (s.brand) form.value.brand = s.brand
      if (s.weight_grams) form.value.weight_grams = Number(s.weight_grams)
      if (s.short_ingredients) form.value.short_ingredients = s.short_ingredients
      if (s.description && !form.value.description) form.value.description = s.description
      if (s.suggested_category_id && !form.value.kategori_id) {
        form.value.kategori_id = s.suggested_category_id
      }
      if (s.suggested_sku && !skuManuallyEdited.value) {
        form.value.sku = s.suggested_sku
      } else if (s.name && !skuManuallyEdited.value) {
        form.value.sku = generateSkuFromName(s.name)
      }
      externalPreviewUrl.value = s.image_preview_url || ''
      barcodeStatus.value = {
        tone: 'success',
        title: `Data produk terisi otomatis dari ${providerLabel} (${sourceLabel})`,
        detail:
          'Nama, merek, berat, dan info produk ditemukan otomatis. Silakan periksa kembali lalu lengkapi kategori, harga modal/eceran, dan stok awal.',
      }
      return
    }

    barcodeStatus.value = {
      tone: 'info',
      title: `Barcode "${code}" tercatat (${sourceLabel})`,
      detail:
        'Barcode belum ditemukan di DB lokal, Open Beauty Facts, Open Products Facts, maupun UPCitemdb. Kode sudah tersimpan untuk restock ke depan — silakan isi nama produk (SKU akan terisi otomatis).',
    }
  } catch (err) {
    barcodeStatus.value = {
      tone: 'danger',
      title: 'Gagal mencari data barcode',
      detail:
        err.response?.data?.message ||
        'Kode barcode tetap tercatat di kolom input. Anda tetap dapat mengisi formulir secara manual.',
    }
  } finally {
    barcodeLookingUp.value = false
  }
}

async function handleQuickBarcodePhoto(event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file) return

  decodingBarcodePhoto.value = true
  barcodeStatus.value = null
  try {
    const result = await decodeImageFile(file)
    if (!result?.barcode) {
      barcodeStatus.value = {
        tone: 'danger',
        title: 'Barcode tidak terbaca dari foto',
        detail:
          'Pastikan garis barcode terlihat jelas, fokus, dan tidak terpotong, lalu coba foto ulang atau ketik manual.',
      }
      return
    }
    await handleBarcodeDetected(result.barcode, 'photo')
  } catch {
    barcodeStatus.value = {
      tone: 'danger',
      title: 'Gagal memproses foto barcode',
      detail: 'Coba pilih foto lain dengan format JPG/PNG yang lebih tajam.',
    }
  } finally {
    decodingBarcodePhoto.value = false
  }
}

useHardwareBarcodeScanner({
  enabled: computed(() => hardwareScannerEnabled.value && !cameraScannerOpen.value),
  onScan: (code) => {
    handleBarcodeDetected(code, 'hardware')
  },
})

// Custom variants toggle & list
const useCustomVariants = ref(false)
const originalInitialStock = ref(null)
const customVariants = ref([
  { name: '', stock: 0 },
])

// Photos state (for edit mode & preview)
const existingPhotos = ref([])
const pendingFiles = ref([])
const previewUrls = ref([])
const uploadingPhoto = ref(false)

// Real-time price warning calculation
const priceWarning = computed(() => {
  const base = Number(form.value.base_price)
  const retail = Number(form.value.retail_price)
  if (!base || !retail) return null

  const minRec = base + 1000
  const maxRec = base + 2000

  if (retail < minRec || retail > maxRec) {
    return `Peringatan: Harga eceran di luar rentang ideal (modal + Rp1.000 s/d Rp2.000). Rentang yang disarankan: Rp${minRec.toLocaleString('id-ID')} - Rp${maxRec.toLocaleString('id-ID')}. (Hanya peringatan, tetap dapat disimpan)`
  }
  return null
})

// Estimated profit calculation
const estimatedProfit = computed(() => {
  const base = Number(form.value.base_price) || 0
  const retail = Number(form.value.retail_price) || 0
  return Math.max(0, retail - base)
})

// Real-time pack price check
const packPriceError = computed(() => {
  if (!form.value.is_pack) return null
  const base = Number(form.value.base_price)
  const retail = Number(form.value.retail_price)
  const pack = Number(form.value.pack_price)

  if (pack && base && retail) {
    if (pack <= base || pack >= retail) {
      return `Harga pack per pcs harus berada di antara harga modal (Rp${base.toLocaleString('id-ID')}) dan harga eceran (Rp${retail.toLocaleString('id-ID')}).`
    }
  }
  return null
})

async function fetchCategories() {
  try {
    const res = await adminService.getCategories()
    categories.value = res.data.data || []
  } catch (err) {
    console.error('Gagal mengambil kategori:', err)
  }
}

async function loadProduct() {
  if (!isEdit.value) return
  loading.value = true
  globalError.value = ''
  try {
    const res = await adminService.getProduct(productId.value)
    const p = res.data.data
    form.value = {
      name: p.name || '',
      kategori_id: p.kategori_id || '',
      brand: p.brand || '',
      sku: p.sku || '',
      barcode: p.barcode || '',
      weight_grams: p.weight_grams || 50,
      base_price: p.base_price || '',
      retail_price: p.retail_price || '',
      is_pack: Boolean(p.pack_price || p.pack_quantity),
      pack_quantity: p.pack_quantity || '',
      pack_price: p.pack_price || '',
      is_preorder: Boolean(p.is_preorder),
      preorder_estimate_days: p.preorder_estimate_days || '',
      short_ingredients: p.short_ingredients || '',
      bpom_number: p.bpom_number || '',
      description: p.description || '',
      is_active: Boolean(p.is_active),
      min_stock: p.min_stock !== undefined && p.min_stock !== null ? p.min_stock : 5,
      initial_stock: p.total_stock || 0,
    }
    skuManuallyEdited.value = Boolean(p.sku)

    const activeVarians = (p.varians || []).filter((v) => v.is_active !== false)
    if (activeVarians.length > 0) {
      if (activeVarians.length === 1 && activeVarians[0].name === 'Standar') {
        useCustomVariants.value = false
        form.value.initial_stock = activeVarians[0].stock
        originalInitialStock.value = activeVarians[0].stock
      } else {
        useCustomVariants.value = true
        originalInitialStock.value = null
        customVariants.value = activeVarians.map(v => ({
          id: v.id,
          name: v.name,
          stock: v.stock,
          original_stock: v.stock,
          is_active: v.is_active,
        }))
      }
    } else {
      useCustomVariants.value = false
      form.value.initial_stock = p.total_stock || 0
      originalInitialStock.value = p.total_stock || 0
    }

    existingPhotos.value = p.fotos || []
  } catch (err) {
    globalError.value = err.response?.data?.message || 'Gagal memuat detail produk.'
  } finally {
    loading.value = false
  }
}

function addVariantRow() {
  customVariants.value.push({ name: '', stock: 0 })
}

function removeVariantRow(index) {
  customVariants.value.splice(index, 1)
  if (customVariants.value.length === 0) {
    customVariants.value.push({ name: '', stock: 0 })
  }
}

function handleFileSelect(e) {
  const files = Array.from(e.target.files || [])
  for (const file of files) {
    if (file.size > 2 * 1024 * 1024) {
      alert(`Berkas ${file.name} melebihi batas ukuran 2 MB.`)
      continue
    }
    pendingFiles.value.push(file)
    previewUrls.value.push({
      file,
      url: URL.createObjectURL(file),
      name: file.name,
    })
  }
  // reset input
  e.target.value = ''
}

function removePendingFile(index) {
  pendingFiles.value.splice(index, 1)
  previewUrls.value.splice(index, 1)
}

async function uploadSinglePhotoInEdit(e) {
  const file = e.target.files?.[0]
  if (!file) return
  if (file.size > 2 * 1024 * 1024) {
    alert('Ukuran foto melebihi batas 2 MB.')
    return
  }

  uploadingPhoto.value = true
  const formData = new FormData()
  formData.append('foto', file)
  try {
    await adminService.uploadPhoto(productId.value, formData)
    await loadProduct()
  } catch (err) {
    alert(err.response?.data?.message || 'Gagal mengunggah foto.')
  } finally {
    uploadingPhoto.value = false
    e.target.value = ''
  }
}

async function setPrimaryPhoto(photoId) {
  try {
    await adminService.updatePhoto(photoId, { is_primary: true })
    await loadProduct()
  } catch (err) {
    alert('Gagal mengatur foto utama.')
  }
}

async function deleteExistingPhoto(photoId) {
  if (!confirm('Hapus foto produk ini?')) return
  try {
    await adminService.deletePhoto(photoId)
    await loadProduct()
  } catch (err) {
    alert(err.response?.data?.message || 'Gagal menghapus foto.')
  }
}

async function saveProduct() {
  errors.value = {}
  globalError.value = ''
  serverWarnings.value = []
  saving.value = true

  const payload = {
    name: form.value.name,
    kategori_id: form.value.kategori_id,
    brand: form.value.brand,
    sku: form.value.sku || null,
    barcode: form.value.barcode || null,
    weight_grams: Number(form.value.weight_grams),
    base_price: Number(form.value.base_price),
    retail_price: Number(form.value.retail_price),
    is_preorder: form.value.is_preorder,
    preorder_estimate_days: form.value.is_preorder ? Number(form.value.preorder_estimate_days) : null,
    short_ingredients: form.value.short_ingredients || null,
    bpom_number: form.value.bpom_number || null,
    description: form.value.description || null,
    is_active: form.value.is_active,
    min_stock: Number(form.value.min_stock) >= 0 ? Number(form.value.min_stock) : 5,
  }

  if (form.value.is_pack) {
    payload.pack_quantity = Number(form.value.pack_quantity) || null
    payload.pack_price = Number(form.value.pack_price) || null
  } else {
    payload.pack_quantity = null
    payload.pack_price = null
  }

  if (useCustomVariants.value) {
    payload.varians = customVariants.value.filter(v => v.name.trim()).map(v => ({
      ...(v.id ? { id: v.id } : {}),
      ...(v.id && v.original_stock !== undefined ? { original_stock: Number(v.original_stock) } : {}),
      name: v.name.trim(),
      stock: Number(v.stock) || 0,
    }))
  } else {
    payload.initial_stock = Number(form.value.initial_stock) || 0
    if (isEdit.value && originalInitialStock.value !== null) {
      payload.original_initial_stock = Number(originalInitialStock.value)
    }
  }

  try {
    let savedProductId = productId.value
    if (isEdit.value) {
      const res = await adminService.updateProduct(productId.value, payload)
      if (res.data.warnings?.length) {
        serverWarnings.value = res.data.warnings
      }
    } else {
      const res = await adminService.createProduct(payload)
      savedProductId = res.data.data.id
      if (res.data.warnings?.length) {
        serverWarnings.value = res.data.warnings
      }
    }

    // Unggah pending photos jika ada
    if (pendingFiles.value.length > 0 && savedProductId) {
      for (let i = 0; i < pendingFiles.value.length; i++) {
        const formData = new FormData()
        formData.append('foto', pendingFiles.value[i])
        formData.append('sort_order', i + 1)
        if (i === 0 && !isEdit.value) {
          formData.append('is_primary', '1')
        }
        try {
          await adminService.uploadPhoto(savedProductId, formData)
        } catch (e) {
          console.error('Gagal mengunggah foto tambahan:', e)
        }
      }
    }

    alert(isEdit.value ? 'Produk berhasil diperbarui!' : 'Produk berhasil ditambahkan!')
    router.push('/admin/products')
  } catch (err) {
    if (err.response?.status === 422 && err.response?.data?.errors) {
      errors.value = err.response.data.errors
      globalError.value = 'Periksa kembali formulir di bawah. Terdapat isian yang belum sesuai.'
    } else {
      globalError.value = err.response?.data?.message || 'Gagal menyimpan produk.'
    }
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  fetchCategories()
  if (isEdit.value) {
    loadProduct()
  }
})
</script>

<template>
  <section class="admin-page">
    <AdminPageHeader
      :eyebrow="isEdit ? 'ADMIN / PRODUK / UBAH' : 'ADMIN / PRODUK / TAMBAH'"
      :title="isEdit ? `Ubah Produk: ${form.name || ''}` : 'Tambah Produk Baru'"
      description="Lengkapi informasi produk, harga, varian, dan foto agar tampil di katalog RiasKu."
    >
      <template #actions>
        <RouterLink to="/admin/products" class="admin-btn admin-btn-outline">
          Kembali
        </RouterLink>
      </template>
    </AdminPageHeader>

    <div v-if="globalError" class="admin-alert-banner danger" role="alert">
      <AdminIcon name="alert-triangle" :size="18" />
      <span>{{ globalError }}</span>
      <button type="button" class="admin-alert-close" aria-label="Tutup peringatan" @click="globalError = ''">
        <AppIcon name="x" :size="18" />
      </button>
    </div>

    <div v-if="loading" class="admin-panel" role="status">
      <AppSkeleton variant="list" :count="5" />
    </div>

    <form v-show="!loading" class="admin-form-layout" @submit.prevent="saveProduct">
      <div class="admin-form-main">
        <!-- 0. Scan Barcode Cepat (Kamera, Foto, atau Alat Scanner USB/Bluetooth) -->
        <article class="admin-panel admin-form-panel barcode-assist-panel" :class="{ 'is-flash': barcodeFlash }">
          <div class="admin-panel-heading barcode-assist-heading">
            <div>
              <h2>
                <AdminIcon name="barcode" :size="18" />
                Scan Barcode &amp; Isi Otomatis <span class="optional-tag">Opsional</span>
              </h2>
              <p>
                Arahkan alat scanner USB/Bluetooth, scan lewat kamera laptop/HP, atau foto barcode kemasan untuk mengisi data produk lebih cepat.
              </p>
            </div>
            <label class="usb-scanner-toggle">
              <input v-model="hardwareScannerEnabled" type="checkbox" />
              <span class="usb-status-dot" :class="{ active: hardwareScannerEnabled }"></span>
              <span>{{ hardwareScannerEnabled ? 'Scanner USB/BT Siap' : 'Scanner USB/BT Nonaktif' }}</span>
            </label>
          </div>

          <div class="barcode-controls-row">
            <div class="barcode-input-group">
              <input
                v-model="form.barcode"
                data-barcode-input="true"
                type="text"
                inputmode="text"
                placeholder="Scan atau ketik Barcode EAN-13 / UPC (contoh: 8993137701234)"
                aria-label="Kode Barcode Produk"
                :class="{ 'is-invalid': errors.barcode }"
                @keydown.enter.prevent="handleBarcodeDetected(form.barcode, 'manual')"
              />
              <button
                type="button"
                class="admin-btn admin-btn-outline"
                :disabled="!form.barcode.trim() || barcodeLookingUp"
                @click="handleBarcodeDetected(form.barcode, 'manual')"
              >
                <AdminIcon name="search" :size="15" />
                {{ barcodeLookingUp ? 'Mencari...' : 'Cari Data' }}
              </button>
            </div>

            <div class="barcode-action-buttons">
              <button
                type="button"
                class="admin-btn admin-btn-primary"
                @click="cameraScannerOpen = true"
              >
                <AdminIcon name="camera" :size="16" />
                Scan Kamera
              </button>

              <input
                ref="quickPhotoBarcodeInputRef"
                type="file"
                accept="image/*"
                capture="environment"
                class="sr-only-input"
                @change="handleQuickBarcodePhoto"
              />
              <button
                type="button"
                class="admin-btn admin-btn-outline"
                :disabled="decodingBarcodePhoto"
                @click="quickPhotoBarcodeInputRef?.click()"
              >
                <AdminIcon name="barcode" :size="16" />
                {{ decodingBarcodePhoto ? 'Membaca Foto...' : 'Foto Barcode' }}
              </button>
            </div>
          </div>
          <small v-if="errors.barcode" class="admin-error-text">{{ errors.barcode[0] }}</small>

          <div
            v-if="barcodeStatus"
            class="barcode-result-card"
            :class="`tone-${barcodeStatus.tone}`"
            role="status"
          >
            <div class="barcode-result-body">
              <img
                v-if="externalPreviewUrl"
                :src="externalPreviewUrl"
                alt="Pratinjau produk dari barcode"
                class="barcode-preview-thumb"
                width="52"
                height="52"
              />
              <div class="barcode-result-copy">
                <strong>{{ barcodeStatus.title }}</strong>
                <p>{{ barcodeStatus.detail }}</p>
              </div>
            </div>

            <div v-if="detectedBpomInfo" class="barcode-existing-actions">
              <span class="barcode-existing-meta">
                Nomor BPOM otomatis terisi: <strong>{{ detectedBpomInfo.number }}</strong>
              </span>
              <div class="barcode-existing-buttons">
                <button
                  type="button"
                  class="admin-btn admin-btn-outline"
                  @click="copyDetectedBpom"
                >
                  <AdminIcon name="check" :size="15" />
                  {{ bpomCopied ? 'Tersalin!' : 'Salin No. BPOM' }}
                </button>
                <a
                  :href="detectedBpomInfo.url"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="admin-btn admin-btn-primary"
                >
                  <AdminIcon name="external" :size="15" />
                  Cek di BPOM RI
                </a>
              </div>
            </div>

            <div v-if="existingBarcodeProduct" class="barcode-existing-actions">
              <span class="barcode-existing-meta">
                SKU: <strong>{{ existingBarcodeProduct.sku || '-' }}</strong> · Stok saat ini: <strong>{{ existingBarcodeProduct.total_stock ?? 0 }}</strong>
              </span>
              <div class="barcode-existing-buttons">
                <RouterLink
                  :to="{ path: '/admin/inventory/incoming', query: { product_id: existingBarcodeProduct.id } }"
                  class="admin-btn admin-btn-primary"
                >
                  <AdminIcon name="plus" :size="15" />
                  Tambah Stok Masuk
                </RouterLink>
                <button
                  type="button"
                  class="admin-btn admin-btn-outline"
                  @click="router.push(`/admin/products/${existingBarcodeProduct.id}/edit`)"
                >
                  <AdminIcon name="edit" :size="15" />
                  Ubah Produk Ini
                </button>
              </div>
            </div>
          </div>
        </article>

        <!-- 1. Informasi Produk -->
        <article class="admin-panel admin-form-panel">
          <div class="admin-panel-heading">
            <div>
              <h2>Informasi Produk</h2>
              <p>Informasi dasar produk kosmetik yang akan dilihat oleh pelanggan.</p>
            </div>
          </div>

          <label class="admin-field">
            Nama Produk <em>*</em>
            <input
              v-model="form.name"
              placeholder="Contoh: Dewy Cushion SPF 35"
              :class="{ 'is-invalid': errors.name }"
              required
            />
            <small v-if="errors.name" class="admin-error-text">{{ errors.name[0] }}</small>
          </label>

          <div class="admin-field-grid">
            <label class="admin-field">
              Kategori <em>*</em>
              <select
                v-model="form.kategori_id"
                :class="{ 'is-invalid': errors.kategori_id }"
                required
              >
                <option value="" disabled>Pilih kategori</option>
                <option v-for="cat in categories" :key="cat.id" :value="cat.id">
                  {{ cat.name }}
                </option>
              </select>
              <small v-if="errors.kategori_id" class="admin-error-text">{{ errors.kategori_id[0] }}</small>
            </label>

            <label class="admin-field">
              Merek / Brand <em>*</em>
              <input
                v-model="form.brand"
                placeholder="Contoh: RiasKu, Somethinc, dsb."
                :class="{ 'is-invalid': errors.brand }"
                required
              />
              <small v-if="errors.brand" class="admin-error-text">{{ errors.brand[0] }}</small>
            </label>
          </div>

          <div class="admin-field-grid">
            <label class="admin-field">
              <span class="sku-label-row">
                <span>SKU / Kode Produk</span>
                <span v-if="!isEdit && !skuManuallyEdited && form.sku" class="sku-auto-badge">Otomatis</span>
              </span>
              <div class="sku-input-row">
                <input
                  v-model="form.sku"
                  placeholder="Otomatis dari nama produk (contoh: RSK-DECU-01)"
                  :class="{ 'is-invalid': errors.sku }"
                  @input="handleSkuManualInput"
                />
                <button
                  type="button"
                  class="admin-btn admin-btn-outline sku-generate-btn"
                  title="Generate SKU otomatis dari kombinasi huruf nama produk"
                  @click="regenerateSkuFromName"
                >
                  <AdminIcon name="refresh" :size="14" />
                  Generate
                </button>
              </div>
              <small class="sku-helper-text">
                Terisi otomatis dari kombinasi huruf nama produk, atau dapat diubah manual kapan saja.
              </small>
              <small v-if="errors.sku" class="admin-error-text">{{ errors.sku[0] }}</small>
            </label>

            <label class="admin-field">
              Berat Bersih (gram) <em>*</em>
              <input
                v-model.number="form.weight_grams"
                type="number"
                min="1"
                placeholder="50"
                :class="{ 'is-invalid': errors.weight_grams }"
                required
              />
              <small v-if="errors.weight_grams" class="admin-error-text">{{ errors.weight_grams[0] }}</small>
            </label>
          </div>

          <label class="admin-field">
            Deskripsi Produk
            <textarea
              v-model="form.description"
              rows="3"
              placeholder="Manfaat, tekstur, cara pemakaian, dan keunggulan produk..."
              :class="{ 'is-invalid': errors.description }"
            ></textarea>
            <small v-if="errors.description" class="admin-error-text">{{ errors.description[0] }}</small>
          </label>

          <div class="admin-field-grid">
            <label class="admin-field">
              Nomor BPOM (opsional)
              <input
                v-model="form.bpom_number"
                placeholder="Contoh: NA18210300123"
                :class="{ 'is-invalid': errors.bpom_number }"
              />
              <small v-if="errors.bpom_number" class="admin-error-text">{{ errors.bpom_number[0] }}</small>
            </label>

            <label class="admin-field">
              Ingredients Singkat (opsional)
              <input
                v-model="form.short_ingredients"
                placeholder="Contoh: Niacinamide, Hyaluronic Acid, Centella"
                :class="{ 'is-invalid': errors.short_ingredients }"
              />
              <small v-if="errors.short_ingredients" class="admin-error-text">{{ errors.short_ingredients[0] }}</small>
            </label>
          </div>
        </article>

        <!-- 2. Harga & Pack -->
        <article class="admin-panel admin-form-panel">
          <div class="admin-panel-heading">
            <div>
              <h2>Harga & Keuntungan</h2>
              <p>Atur harga modal (kulakan) dan harga jual eceran serta opsi pack grosir.</p>
            </div>
          </div>

          <div class="admin-field-grid">
            <label class="admin-field">
              Harga Modal / Kulakan (Rp) <em>*</em>
              <input
                v-model.number="form.base_price"
                type="number"
                min="1"
                placeholder="Contoh: 30000"
                :class="{ 'is-invalid': errors.base_price }"
                required
              />
              <small v-if="errors.base_price" class="admin-error-text">{{ errors.base_price[0] }}</small>
            </label>

            <label class="admin-field">
              Harga Jual Eceran (Rp) <em>*</em>
              <input
                v-model.number="form.retail_price"
                type="number"
                min="1"
                placeholder="Contoh: 31500"
                :class="{ 'is-invalid': errors.retail_price }"
                required
              />
              <small v-if="errors.retail_price" class="admin-error-text">{{ errors.retail_price[0] }}</small>
            </label>
          </div>

          <!-- Profit Hint -->
          <div v-if="form.base_price && form.retail_price" class="admin-profit-hint">
            Estimasi Keuntungan Eceran: <strong>Rp{{ estimatedProfit.toLocaleString('id-ID') }}</strong> per pcs
          </div>

          <!-- Price Warning Notification -->
          <div v-if="priceWarning" class="admin-warning-box">
            <AdminIcon name="alert-circle" :size="16" />
            <span>{{ priceWarning }}</span>
          </div>

          <!-- Toggle Pack -->
          <div class="admin-section-divider"></div>
          <label class="admin-switch-row">
            <span>
              <strong>Jual per pack / grosir</strong>
              <small>Aktifkan jika produk memiliki opsi pembelian bundle/pack dengan harga khusus.</small>
            </span>
            <input v-model="form.is_pack" type="checkbox" class="admin-toggle" />
          </label>

          <div v-if="form.is_pack" class="admin-pack-fields">
            <div class="admin-field-grid">
              <label class="admin-field">
                Jumlah Isi dalam 1 Pack (pcs) <em>*</em>
                <input
                  v-model.number="form.pack_quantity"
                  type="number"
                  min="2"
                  placeholder="Contoh: 6"
                  :class="{ 'is-invalid': errors.pack_quantity }"
                  required
                />
                <small v-if="errors.pack_quantity" class="admin-error-text">{{ errors.pack_quantity[0] }}</small>
              </label>

              <label class="admin-field">
                Harga per pcs saat beli pack (Rp) <em>*</em>
                <input
                  v-model.number="form.pack_price"
                  type="number"
                  min="1"
                  placeholder="Contoh: 30800"
                  :class="{ 'is-invalid': errors.pack_price || packPriceError }"
                  required
                />
                <small v-if="errors.pack_price" class="admin-error-text">{{ errors.pack_price[0] }}</small>
                <small v-else-if="packPriceError" class="admin-error-text">{{ packPriceError }}</small>
                <small v-else class="admin-hint-text">
                  Wajib berada di antara harga modal dan harga eceran.
                </small>
              </label>
            </div>
          </div>
        </article>

        <!-- 3. Varian dan Stok -->
        <article class="admin-panel admin-form-panel">
          <div class="admin-panel-heading">
            <div>
              <h2>Varian dan Stok</h2>
              <p>Kelola pilihan varian warna/shade/ukuran dan stok awal produk.</p>
            </div>
          </div>

          <label class="admin-switch-row">
            <span>
              <strong>Gunakan varian kustom (warna / shade / ukuran)</strong>
              <small>Bila tidak diaktifkan, produk otomatis memiliki satu varian "Standar".</small>
            </span>
            <input v-model="useCustomVariants" type="checkbox" class="admin-toggle" />
          </label>

          <!-- Standard variant single stock -->
          <div v-if="!useCustomVariants" class="admin-standard-variant">
            <label class="admin-field">
              Jumlah Stok Produk (Varian Standar) <em>*</em>
              <input
                v-model.number="form.initial_stock"
                type="number"
                min="0"
                placeholder="10"
                :class="{ 'is-invalid': errors.initial_stock }"
                required
              />
              <small v-if="errors.initial_stock" class="admin-error-text">{{ errors.initial_stock[0] }}</small>
              <small class="admin-hint-text">Produk akan dibuat dengan satu varian bernama "Standar".</small>
            </label>
          </div>

          <!-- Custom variants list -->
          <div v-else class="admin-custom-variants-table">
            <div
              v-for="(variant, idx) in customVariants"
              :key="idx"
              class="admin-variant-row"
            >
              <label class="admin-field variant-name-field">
                Nama Varian {{ idx + 1 }}
                <input
                  v-model="variant.name"
                  placeholder="Contoh: 01 Natural / 50ml"
                  required
                />
              </label>
              <label class="admin-field variant-stock-field">
                Stok
                <input
                  v-model.number="variant.stock"
                  type="number"
                  min="0"
                  placeholder="0"
                  required
                />
              </label>
              <button
                type="button"
                class="admin-icon-button danger remove-variant-btn"
                title="Hapus baris"
                @click="removeVariantRow(idx)"
              >
                <AdminIcon name="trash" :size="16" />
              </button>
            </div>

            <small v-if="errors.varians" class="admin-error-text">{{ errors.varians[0] }}</small>

            <button
              type="button"
              class="admin-btn admin-btn-outline admin-btn-small add-variant-btn"
              @click="addVariantRow"
            >
              <AdminIcon name="plus" :size="14" /> Tambah Varian Baru
            </button>
          </div>

          <!-- Min stock threshold field -->
          <div class="admin-standard-variant admin-min-stock-wrap">
            <label class="admin-field">
              Batas Minimum Stok (Peringatan Restock)
              <input
                v-model.number="form.min_stock"
                type="number"
                min="0"
                placeholder="5"
                :class="{ 'is-invalid': errors.min_stock }"
              />
              <small v-if="errors.min_stock" class="admin-error-text">{{ errors.min_stock[0] }}</small>
              <small class="admin-hint-text">Sistem akan memicu peringatan restock ("Stok Menipis" / "Stok Habis") saat total stok &le; nilai ini (default: 5 pcs).</small>
            </label>
          </div>
        </article>

        <!-- 4. Pengelola Foto Produk -->
        <article class="admin-panel admin-form-panel">
          <div class="admin-panel-heading">
            <div>
              <h2>Foto Produk</h2>
              <p>Format yang diterima: JPG, PNG, WEBP. Maksimal 2 MB per foto.</p>
            </div>
          </div>

          <!-- Existing photos in edit mode -->
          <div v-if="existingPhotos.length > 0" class="admin-photos-grid">
            <div
              v-for="photo in existingPhotos"
              :key="photo.id"
              class="admin-photo-card"
              :class="{ 'is-primary-card': photo.is_primary }"
            >
              <img :src="photo.image_url" alt="Foto produk" class="card-thumb" />
              <div class="card-badges">
                <span v-if="photo.is_primary" class="badge-primary">Foto Utama</span>
              </div>
              <div class="card-actions">
                <button
                  v-if="!photo.is_primary"
                  type="button"
                  class="btn-card-action"
                  @click="setPrimaryPhoto(photo.id)"
                >
                  Jadikan Utama
                </button>
                <button
                  type="button"
                  class="btn-card-action danger"
                  @click="deleteExistingPhoto(photo.id)"
                >
                  Hapus
                </button>
              </div>
            </div>
          </div>

          <!-- Pending uploaded files preview -->
          <div v-if="previewUrls.length > 0" class="admin-photos-grid">
            <div
              v-for="(prev, idx) in previewUrls"
              :key="idx"
              class="admin-photo-card"
            >
              <img :src="prev.url" alt="Preview" class="card-thumb" />
              <div class="card-badges">
                <span v-if="idx === 0 && !existingPhotos.length" class="badge-primary">Utama (calon)</span>
              </div>
              <div class="card-actions">
                <button
                  type="button"
                  class="btn-card-action danger"
                  @click="removePendingFile(idx)"
                >
                  Batal
                </button>
              </div>
            </div>
          </div>

          <!-- Upload Dropzone / Button -->
          <div class="admin-upload-zone">
            <AdminIcon name="image" :size="32" />
            <p>Pilih foto produk dari komputer</p>
            <label class="admin-btn admin-btn-outline admin-btn-small upload-trigger">
              Pilih Berkas
              <input
                type="file"
                accept="image/png, image/jpeg, image/webp"
                multiple
                hidden
                @change="isEdit ? uploadSinglePhotoInEdit($event) : handleFileSelect($event)"
              />
            </label>
            <small v-if="uploadingPhoto">Sedang mengunggah foto...</small>
            <small v-else>PNG, JPG, atau WEBP. Maksimal 2 MB.</small>
          </div>
        </article>
      </div>

      <!-- Aside Settings (Status & Pre-Order) -->
      <aside class="admin-form-aside">
        <article class="admin-panel admin-form-panel">
          <h2>Status & Pemesanan</h2>

          <!-- Status Aktif -->
          <label class="admin-switch-row">
            <span>
              <strong>Produk aktif</strong>
              <small>Produk tampil dan dapat dibeli di katalog pelanggan.</small>
            </span>
            <input v-model="form.is_active" type="checkbox" class="admin-toggle" />
          </label>

          <div class="admin-section-divider"></div>

          <!-- Pre-Order Toggle -->
          <label class="admin-switch-row">
            <span>
              <strong>Bisa Pre-Order</strong>
              <small>Pelanggan dapat memesan saat stok kosong.</small>
            </span>
            <input v-model="form.is_preorder" type="checkbox" class="admin-toggle" />
          </label>

          <!-- Pre-Order Estimate Days -->
          <div v-if="form.is_preorder" class="admin-preorder-estimate">
            <label class="admin-field">
              Estimasi Pre-Order (Hari) <em>*</em>
              <input
                v-model.number="form.preorder_estimate_days"
                type="number"
                min="1"
                max="6"
                placeholder="1 sampai 6 hari"
                :class="{ 'is-invalid': errors.preorder_estimate_days }"
                required
              />
              <small v-if="errors.preorder_estimate_days" class="admin-error-text">
                {{ errors.preorder_estimate_days[0] }}
              </small>
              <small v-else class="admin-hint-text">Wajib diisi antara 1 sampai 6 hari.</small>
            </label>
          </div>
        </article>

        <!-- Submit Button -->
        <button
          class="admin-btn admin-btn-primary admin-submit"
          type="submit"
          :disabled="saving"
        >
          <AdminIcon name="check" :size="16" />
          {{ saving ? 'Menyimpan...' : (isEdit ? 'Simpan Perubahan' : 'Simpan Produk') }}
        </button>
      </aside>
    </form>

    <BarcodeScannerModal
      :open="cameraScannerOpen"
      @close="cameraScannerOpen = false"
      @detected="(evt) => handleBarcodeDetected(evt.barcode, evt.source)"
    />
  </section>
</template>

<style scoped>
.admin-alert-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.admin-section-divider {
  height: 1px;
  background-color: var(--c-border);
  margin: var(--s-4) 0;
}

.admin-error-text {
  color: var(--c-danger);
  font-size: var(--fs-13);
  margin-top: 4px;
  display: block;
}

.admin-hint-text {
  color: var(--c-text-2);
  font-size: var(--fs-13);
  margin-top: 4px;
  display: block;
}

.admin-min-stock-wrap {
  margin-top: var(--s-4);
  border-top: 1px dashed var(--c-border);
  padding-top: var(--s-4);
}

.admin-profit-hint {
  font-size: var(--fs-13);
  color: var(--c-success);
  margin-top: 6px;
}

.admin-variant-row {
  display: flex;
  flex-direction: column;
  gap: var(--s-3);
  align-items: stretch;
  margin-bottom: var(--s-3);
  padding-bottom: var(--s-3);
  border-bottom: 1px dashed var(--c-border);
}

.variant-name-field,
.variant-stock-field {
  min-width: 0;
}

.remove-variant-btn {
  align-self: flex-end;
}

@media (min-width: 480px) {
  .admin-variant-row {
    flex-direction: row;
    align-items: flex-end;
    padding-bottom: 0;
    border-bottom: none;
  }

  .variant-name-field {
    flex: 3;
  }

  .variant-stock-field {
    flex: 1;
  }

  .remove-variant-btn {
    margin-bottom: 2px;
  }
}

.add-variant-btn {
  margin-top: var(--s-2);
}

.admin-photos-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(136px, 1fr));
  gap: var(--s-3);
  margin-bottom: var(--s-4);
}

.admin-photo-card {
  position: relative;
  border-radius: var(--r-md);
  border: 1px solid var(--c-border);
  padding: var(--s-2);
  background-color: var(--c-surface);
  display: flex;
  flex-direction: column;
  gap: var(--s-2);
}

.admin-photo-card.is-primary-card {
  border-color: var(--c-primary);
  box-shadow: 0 0 0 2px var(--c-primary-soft);
}

.card-thumb {
  width: 100%;
  height: 112px;
  object-fit: cover;
  border-radius: var(--r-sm);
}

.card-badges {
  min-height: 22px;
}

.badge-primary {
  display: inline-block;
  font-size: var(--fs-12);
  background-color: var(--c-primary);
  color: var(--c-on-primary);
  padding: 2px 8px;
  border-radius: var(--r-pill);
  font-weight: 600;
}

.card-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 6px;
}

.btn-card-action {
  min-height: 36px;
  font-size: var(--fs-12);
  font-weight: 600;
  background: transparent;
  border: 1px solid var(--c-border);
  border-radius: var(--r-sm);
  padding: 4px 8px;
  cursor: pointer;
  color: var(--c-text);
}

.btn-card-action:focus-visible,
.usb-scanner-toggle:focus-within,
.barcode-input-group input:focus-visible {
  outline: 2px solid var(--c-primary);
  outline-offset: 2px;
}

.btn-card-action.danger {
  color: var(--c-danger);
  border-color: color-mix(in srgb, var(--c-danger) 30%, transparent);
}

.admin-upload-zone {
  border: 2px dashed var(--c-border);
  border-radius: var(--r-lg);
  padding: var(--s-5);
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--s-3);
  color: var(--c-text-2);
}

.upload-trigger {
  cursor: pointer;
}

.is-invalid {
  border-color: var(--c-danger);
}

.barcode-assist-panel {
  border-color: var(--c-border);
  background: linear-gradient(180deg, var(--c-surface) 0%, var(--c-surface-2) 100%);
  transition: border-color var(--dur-2) var(--ease), box-shadow var(--dur-2) var(--ease);
}

.barcode-assist-panel.is-flash {
  border-color: var(--c-success);
  box-shadow: 0 0 0 3px rgb(47 122 85 / 0.16);
}

.barcode-assist-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--s-3);
  flex-wrap: wrap;
}

.barcode-assist-heading h2 {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--s-2);
}

.optional-tag {
  font-family: var(--font-body);
  font-size: var(--fs-12);
  font-weight: 600;
  color: var(--c-primary-hover);
  background: var(--c-primary-soft);
  padding: 2px 8px;
  border-radius: var(--r-pill);
}

.usb-scanner-toggle {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: var(--tap);
  padding: 0 var(--s-3);
  border-radius: var(--r-pill);
  border: 1px solid var(--c-border);
  background: var(--c-surface);
  font-size: var(--fs-12);
  font-weight: 600;
  color: var(--c-text);
  cursor: pointer;
  user-select: none;
}

.usb-scanner-toggle input {
  position: absolute;
  opacity: 0;
  width: 0;
  height: 0;
}

.usb-status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--c-text-3);
}

.usb-status-dot.active {
  background: var(--c-success);
  box-shadow: 0 0 0 3px rgb(47 122 85 / 0.18);
}

.barcode-controls-row {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s-3);
  align-items: center;
}

.barcode-input-group {
  flex: 1 1 280px;
  display: flex;
  flex-direction: column;
  gap: var(--s-2);
}

.barcode-input-group input {
  flex: 1;
  min-width: 0;
  min-height: var(--tap);
  padding: 0 var(--s-3);
  border: 1px solid var(--c-border);
  border-radius: var(--r-md);
  background: var(--c-surface);
  color: var(--c-text);
  font-family: var(--font-body);
  font-variant-numeric: tabular-nums;
  font-size: var(--fs-16);
}

.barcode-action-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s-2);
}

.barcode-result-card {
  margin-top: var(--s-2);
  padding: var(--s-3);
  border-radius: var(--r-md);
  border: 1px solid var(--c-border);
  background: var(--c-surface);
  display: flex;
  flex-direction: column;
  gap: var(--s-3);
}

.barcode-result-card.tone-success {
  border-color: color-mix(in srgb, var(--c-success) 30%, transparent);
  background: var(--c-success-soft);
  color: var(--c-success);
}

.barcode-result-card.tone-warning {
  border-color: color-mix(in srgb, var(--c-warning) 30%, transparent);
  background: var(--c-warning-soft);
  color: var(--c-warning);
}

.barcode-result-card.tone-info {
  border-color: color-mix(in srgb, var(--c-info) 30%, transparent);
  background: var(--c-info-soft);
  color: var(--c-info);
}

.barcode-result-card.tone-danger {
  border-color: color-mix(in srgb, var(--c-danger) 30%, transparent);
  background: var(--c-danger-soft);
  color: var(--c-danger);
}

.barcode-result-body {
  display: flex;
  align-items: center;
  gap: var(--s-3);
}

.barcode-preview-thumb {
  width: 52px;
  height: 52px;
  border-radius: var(--r-sm);
  object-fit: cover;
  border: 1px solid var(--c-border);
  background: var(--c-surface);
  flex: 0 0 auto;
}

.barcode-result-copy strong {
  display: block;
  font-size: var(--fs-14);
  margin-bottom: 2px;
}

.barcode-result-copy p {
  margin: 0;
  font-size: var(--fs-12);
  line-height: 1.5;
}

.barcode-existing-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--s-2);
  flex-wrap: wrap;
  padding-top: var(--s-2);
  border-top: 1px dashed var(--c-border);
}

.barcode-existing-meta {
  font-size: var(--fs-12);
}

.barcode-existing-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s-2);
}

.sku-label-row {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--s-2);
}

.sku-auto-badge {
  font-size: var(--fs-12);
  font-weight: 700;
  color: var(--c-success);
  background: var(--c-success-soft);
  padding: 2px 8px;
  border-radius: var(--r-pill);
}

.sku-input-row {
  display: flex;
  flex-direction: column;
  gap: var(--s-2);
  align-items: stretch;
}

.sku-input-row input {
  flex: 1;
  min-width: 0;
}

.sku-generate-btn {
  white-space: nowrap;
  padding-inline: var(--s-3);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}

@media (min-width: 480px) {
  .barcode-input-group,
  .sku-input-row {
    flex-direction: row;
    align-items: stretch;
  }
}

.sku-helper-text {
  display: block;
  margin-top: 4px;
  font-size: var(--fs-12);
  color: var(--c-text-2);
}

.sr-only-input {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
}
</style>
