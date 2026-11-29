<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AppEmptyState from '@/components/AppEmptyState.vue'
import AppIcon from '@/components/AppIcon.vue'
import PaymentModal from '@/components/PaymentModal.vue'
import { useCartStore } from '@/stores/cart'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'
import { cancelOrder, createOrder } from '@/services/checkoutService'
import { createPaymentIntent } from '@/services/paymentService'
import { getRates, getZones } from '@/services/shippingService'
import { formatRupiah } from '@/utils/currency'

const cart = useCartStore()
const auth = useAuthStore()
const ui = useUiStore()

const NO_DETAIL = '__none__'

const isSubmitting = ref(false)
const isCancellingPending = ref(false)
const isInitializing = ref(true)
const loadingZones = ref(true)
const loadingRates = ref(false)
const errorMessage = ref('')
const infoMessage = ref('')
const shippingError = ref('')
const activeOrder = ref(null)
const activePayment = ref(null)
const completedOrder = ref(null)
const pendingOrderFingerprint = ref('')
const showPaymentModal = ref(false)

const hasPendingOnlineOrder = computed(() => Boolean(
  activeOrder.value
  && activePayment.value
  && !completedOrder.value
  && activeOrder.value.payment_method !== 'cod',
))

const zones = ref([])
const quote = ref(null)
const selectedOptionKey = ref('')
let quoteRequestId = 0

const errors = ref({
  name: '',
  phone: '',
  address: '',
  province: '',
  city: '',
  district: '',
  postalCode: '',
  service: '',
})

const method = ref('cod')
const onlineChannel = ref('qris')

const buyer = ref({
  name: auth.user?.username || auth.user?.name || '',
  phone: '',
  address: '',
  province: '',
  city: '',
  district: '',
  postalCode: '',
  notes: '',
})

const provinces = computed(() => [...new Set(zones.value.map((z) => z.province))])

const cities = computed(() => [...new Set(
  zones.value
    .filter((z) => z.province === buyer.value.province)
    .map((z) => z.city),
)])

const districts = computed(() => [...new Set(
  zones.value
    .filter((z) => z.province === buyer.value.province && z.city === buyer.value.city)
    .map((z) => z.district || NO_DETAIL),
)])

const postalCodes = computed(() => [...new Set(
  zones.value
    .filter((z) =>
      z.province === buyer.value.province
      && z.city === buyer.value.city
      && (z.district || NO_DETAIL) === buyer.value.district)
    .map((z) => z.postal_code || NO_DETAIL),
)])

const selectedZone = computed(() => zones.value.find((z) =>
  z.province === buyer.value.province
  && z.city === buyer.value.city
  && (z.district || NO_DETAIL) === buyer.value.district
  && (z.postal_code || NO_DETAIL) === buyer.value.postalCode,
) || null)

const selectedRate = computed(() => quote.value?.options?.find(
  (opt) => `${opt.courier}|${opt.service}` === selectedOptionKey.value,
) || null)

const isSurabaya = computed(() => {
  if (selectedZone.value) {
    return Boolean(selectedZone.value.cod_available) || String(selectedZone.value.city || '').toLowerCase().includes('surabaya')
  }
  return String(buyer.value.city || '').toLowerCase().includes('surabaya')
})

const hasPreorderItems = computed(() => cart.items.some((item) => Boolean(item.is_preorder_item)))
const maxPreorderDays = computed(() => {
  const days = cart.items
    .filter((item) => Boolean(item.is_preorder_item))
    .map((item) => Number(item.preorder_estimate_days || 0))
    .filter((d) => d > 0)
  return days.length ? Math.max(...days) : null
})

const subtotalAmount = computed(() => {
  if (
    quote.value?.subtotal !== undefined
    && quote.value?.subtotal !== null
    && rateItemPayload.value.length === cart.items.length
  ) {
    return Number(quote.value.subtotal)
  }
  return Number(cart.subtotal || 0)
})

const shippingCostAmount = computed(() => {
  if (selectedRate.value) {
    return Number(selectedRate.value.cost || 0)
  }
  return 0
})

const grandTotalAmount = computed(() => subtotalAmount.value + shippingCostAmount.value)

const rateItemPayload = computed(() => cart.items
  .filter((item) => item.id && (item.variantId ?? item.variant_id))
  .map((item) => ({
    product_id: Number(item.id),
    variant_id: Number(item.variantId ?? item.variant_id),
    quantity: Number(item.quantity || 1),
  })))

const currentCheckoutStep = computed(() => {
  if (selectedRate.value && method.value) return 3
  if (selectedZone.value) return 2
  return 1
})

function syncStickyBar() {
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 1024
  ui.setStickyBottomBar(Boolean(
    isMobile
    && cart.items.length > 0
    && !completedOrder.value
    && !showPaymentModal.value,
  ))
}

watch([() => cart.items.length, completedOrder, showPaymentModal], syncStickyBar)

function formatNumber(value) {
  return new Intl.NumberFormat('id-ID').format(Number(value) || 0)
}

function formatWeightKg(weightGrams) {
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(
    (Number(weightGrams) || 0) / 1000,
  )
}

function handleProvinceChange() {
  errors.value.province = ''
  buyer.value.city = ''
  buyer.value.district = ''
  buyer.value.postalCode = ''
  if (cities.value.length === 1) {
    buyer.value.city = cities.value[0]
    handleCityChange()
  }
}

function handleCityChange() {
  errors.value.city = ''
  buyer.value.district = ''
  buyer.value.postalCode = ''
  if (districts.value.length === 1) {
    buyer.value.district = districts.value[0]
    handleDistrictChange()
  }
}

function handleDistrictChange() {
  errors.value.district = ''
  buyer.value.postalCode = ''
  if (postalCodes.value.length === 1) {
    buyer.value.postalCode = postalCodes.value[0]
  }
}

watch(isSurabaya, (supported) => {
  if (!supported && method.value === 'cod') {
    method.value = 'online'
  }
})

async function loadShippingQuote() {
  const requestId = ++quoteRequestId
  quote.value = null
  selectedOptionKey.value = ''
  shippingError.value = ''
  loadingRates.value = false

  if (!selectedZone.value) return
  if (rateItemPayload.value.length === 0) {
    if (cart.items.length > 0) {
      shippingError.value = 'Sebagian item keranjang belum memiliki varian valid. Mohon perbarui keranjang belanja Anda.'
    }
    return
  }

  loadingRates.value = true
  try {
    const result = await getRates({
      destination_zone_id: selectedZone.value.id,
      items: rateItemPayload.value,
    })
    if (requestId !== quoteRequestId || String(result.destination?.id) !== String(selectedZone.value?.id)) {
      return
    }
    quote.value = result
    const firstOption = result.options?.[0]
    if (firstOption) {
      selectedOptionKey.value = `${firstOption.courier}|${firstOption.service}`
    }
  } catch (err) {
    if (requestId !== quoteRequestId) return
    shippingError.value = err.response?.data?.message || 'Ongkos kirim belum dapat dihitung untuk zona ini.'
  } finally {
    if (requestId === quoteRequestId) {
      loadingRates.value = false
    }
  }
}

watch(
  () => `${selectedZone.value?.id ?? ''}|${rateItemPayload.value.map((i) => `${i.product_id}:${i.variant_id}:${i.quantity}`).join(',')}`,
  () => {
    if (isInitializing.value) return
    loadShippingQuote()
  },
)

onMounted(async () => {
  window.addEventListener('resize', syncStickyBar)
  loadingZones.value = true
  isInitializing.value = true
  try {
    const [, list] = await Promise.all([
      cart.hydrateCart(),
      getZones(),
    ])
    zones.value = Array.isArray(list) ? list : []

    const defaultZone = zones.value.find(
      (z) => String(z.city).toLowerCase() === 'surabaya' && String(z.district || '').toLowerCase() === 'gubeng',
    ) || zones.value.find(
      (z) => String(z.city).toLowerCase().includes('surabaya'),
    ) || zones.value[0]

    if (defaultZone) {
      buyer.value.province = defaultZone.province
      buyer.value.city = defaultZone.city
      buyer.value.district = defaultZone.district || NO_DETAIL
      buyer.value.postalCode = defaultZone.postal_code || NO_DETAIL
    }
  } catch (err) {
    shippingError.value = err.response?.data?.message || 'Daftar zona pengiriman belum dapat dimuat.'
  } finally {
    loadingZones.value = false
    isInitializing.value = false
    syncStickyBar()
    if (selectedZone.value && rateItemPayload.value.length > 0) {
      loadShippingQuote()
    }
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', syncStickyBar)
  ui.setStickyBottomBar(false)
})

function validateField(field) {
  if (field === 'name') {
    const val = (buyer.value.name || '').trim()
    if (!val) errors.value.name = 'Nama lengkap penerima wajib diisi.'
    else if (val.length < 3) errors.value.name = 'Nama penerima minimal 3 karakter.'
    else errors.value.name = ''
  }

  if (field === 'phone') {
    const clean = (buyer.value.phone || '').trim().replace(/[\s-]/g, '')
    if (!clean) errors.value.phone = 'Nomor WhatsApp aktif wajib diisi.'
    else if (!/^(\+62|62|0)8[0-9]{8,12}$/.test(clean)) {
      errors.value.phone = 'Nomor WhatsApp tidak valid (contoh: 081234567890, 10–14 digit angka).'
    } else errors.value.phone = ''
  }

  if (field === 'address') {
    const val = (buyer.value.address || '').trim()
    if (!val) errors.value.address = 'Alamat lengkap pengiriman wajib diisi.'
    else if (val.length < 8) {
      errors.value.address = 'Alamat terlalu singkat (sertakan nama jalan, RT/RW, dan nomor rumah).'
    } else errors.value.address = ''
  }

  if (field === 'province') {
    errors.value.province = buyer.value.province ? '' : 'Provinsi tujuan wajib dipilih.'
  }

  if (field === 'city') {
    errors.value.city = buyer.value.city ? '' : 'Kota tujuan pengiriman wajib dipilih.'
  }

  if (field === 'district') {
    errors.value.district = buyer.value.district ? '' : 'Kecamatan tujuan wajib dipilih.'
  }

  if (field === 'postalCode') {
    if (zones.value.length > 0) {
      errors.value.postalCode = buyer.value.postalCode ? '' : 'Kode pos tujuan wajib dipilih.'
    } else {
      const val = (buyer.value.postalCode || '').trim()
      errors.value.postalCode = val && !/^\d{5}$/.test(val) ? 'Kode pos harus terdiri dari 5 digit angka.' : ''
    }
  }

  if (field === 'service') {
    if (!selectedZone.value) {
      errors.value.service = 'Pilih provinsi, kota, kecamatan, dan kode pos terlebih dahulu untuk menghitung ongkos kirim.'
    } else if (!selectedRate.value) {
      errors.value.service = 'Silakan pilih layanan kurir pengiriman terlebih dahulu.'
    } else {
      errors.value.service = ''
    }
  }
}

async function validateForm() {
  const orderedFields = ['name', 'phone', 'province', 'city', 'district', 'postalCode', 'address', 'service']
  orderedFields.forEach((f) => validateField(f))

  const firstInvalidKey = orderedFields.find((f) => Boolean(errors.value[f]))
  if (firstInvalidKey) {
    await nextTick()
    const targetId = `checkout-${firstInvalidKey}`
    document.getElementById(targetId)?.focus()
    return false
  }

  return true
}

function buildCheckoutFingerprint() {
  return JSON.stringify({
    name: buyer.value.name.trim(),
    phone: buyer.value.phone.trim(),
    address: buyer.value.address.trim(),
    notes: (buyer.value.notes || '').trim(),
    zoneId: selectedZone.value?.id ?? null,
    courier: selectedRate.value?.courier ?? null,
    service: selectedRate.value?.service ?? null,
    items: cart.items.map((item) => ({
      id: item.id,
      variantId: item.variantId ?? item.variant_id ?? null,
      quantity: item.quantity,
    })),
  })
}

function handlePaymentSuccess(result) {
  if (result?.order) {
    activeOrder.value = { ...activeOrder.value, ...result.order }
  }
  if (result?.payment) {
    activePayment.value = { ...activePayment.value, ...result.payment }
  }
  completedOrder.value = activeOrder.value
  pendingOrderFingerprint.value = ''
  infoMessage.value = ''
  cart.resetCart()
}

function handleClosePaymentModal() {
  showPaymentModal.value = false
}

async function handleCancelPendingOrder() {
  if (!activeOrder.value?.order_code || isCancellingPending.value) return
  isCancellingPending.value = true
  errorMessage.value = ''
  infoMessage.value = ''
  try {
    const res = await cancelOrder(activeOrder.value.order_code)
    activeOrder.value = null
    activePayment.value = null
    pendingOrderFingerprint.value = ''
    infoMessage.value = res?.message || 'Pesanan sebelumnya dibatalkan dan keranjang Anda tetap tersimpan.'
  } catch (err) {
    errorMessage.value = err.response?.data?.message || 'Gagal membatalkan pesanan sebelumnya.'
  } finally {
    isCancellingPending.value = false
  }
}

async function submitCheckout() {
  if (cart.items.length === 0) {
    errorMessage.value = 'Keranjang belanja Anda masih kosong.'
    return
  }

  if (method.value === 'cod' && !isSurabaya.value) {
    errorMessage.value = 'Metode pembayaran COD hanya dapat digunakan untuk pengiriman wilayah Kota Surabaya.'
    return
  }

  if (!(await validateForm())) {
    errorMessage.value = 'Mohon periksa kembali formulir Anda. Masih terdapat isian yang belum sesuai.'
    return
  }

  isSubmitting.value = true
  errorMessage.value = ''
  infoMessage.value = ''

  const currentFingerprint = buildCheckoutFingerprint()

  if (
    method.value === 'online'
    && hasPendingOnlineOrder.value
    && pendingOrderFingerprint.value === currentFingerprint
  ) {
    try {
      const intent = await createPaymentIntent(activeOrder.value.id || activeOrder.value.order_code, onlineChannel.value)
      activePayment.value = intent
      activeOrder.value = { ...activeOrder.value, payment_channel: onlineChannel.value }
      showPaymentModal.value = true
      return
    } catch (err) {
      errorMessage.value = err.response?.data?.message || err.message || 'Gagal memuat ulang instruksi pembayaran.'
      return
    } finally {
      isSubmitting.value = false
    }
  }

  if (hasPendingOnlineOrder.value && activeOrder.value?.order_code) {
    try {
      await cancelOrder(activeOrder.value.order_code)
    } catch {
      // Lanjutkan pembuatan pesanan baru
    }
    activeOrder.value = null
    activePayment.value = null
    pendingOrderFingerprint.value = ''
  }

  const cleanDistrict = buyer.value.district === NO_DETAIL ? null : buyer.value.district
  const cleanPostal = buyer.value.postalCode === NO_DETAIL ? null : buyer.value.postalCode

  const payload = {
    customer_name: buyer.value.name.trim(),
    customer_phone: buyer.value.phone.trim(),
    shipping_address: buyer.value.address.trim(),
    shipping_city: selectedZone.value?.city || buyer.value.city,
    shipping_district: selectedZone.value?.district || cleanDistrict || null,
    shipping_postal_code: selectedZone.value?.postal_code || cleanPostal || null,
    ...(selectedZone.value && selectedRate.value ? {
      destination_zone_id: selectedZone.value.id,
      courier: selectedRate.value.courier,
      service: selectedRate.value.service,
    } : {}),
    payment_method: method.value,
    payment_channel: method.value === 'cod' ? 'cash' : onlineChannel.value,
    notes: buyer.value.notes ? buyer.value.notes.trim() : null,
    items: cart.items.map((item) => ({
      produk_id: item.id,
      produk_varian_id: item.variantId ?? item.variant_id ?? null,
      quantity: item.quantity,
    })),
  }

  try {
    const result = await createOrder(payload)
    activeOrder.value = result.order || result
    activePayment.value = result.payment || null

    if (method.value === 'cod') {
      completedOrder.value = activeOrder.value
      pendingOrderFingerprint.value = ''
      cart.resetCart()
    } else {
      completedOrder.value = null
      pendingOrderFingerprint.value = currentFingerprint
    }

    showPaymentModal.value = true
  } catch (err) {
    const backendMsg = err.response?.data?.message
    const backendErrors = err.response?.data?.errors
    if (backendErrors && typeof backendErrors === 'object') {
      if (backendErrors.customer_name) errors.value.name = backendErrors.customer_name[0]
      if (backendErrors.customer_phone) errors.value.phone = backendErrors.customer_phone[0]
      if (backendErrors.shipping_address) errors.value.address = backendErrors.shipping_address[0]
      if (backendErrors.shipping_city) errors.value.city = backendErrors.shipping_city[0]
      if (backendErrors.shipping_district) errors.value.district = backendErrors.shipping_district[0]
      if (backendErrors.shipping_postal_code) errors.value.postalCode = backendErrors.shipping_postal_code[0]
      if (backendErrors.service || backendErrors.courier) {
        errors.value.service = (backendErrors.service || backendErrors.courier)[0]
      }

      const firstKey = Object.keys(backendErrors)[0]
      errorMessage.value = backendErrors[firstKey][0] || backendMsg || 'Gagal memproses checkout.'
    } else {
      errorMessage.value = backendMsg || err.message || 'Terjadi kesalahan saat memproses pesanan.'
    }
  } finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <section class="page-container inner-page checkout-page">
    <h1 class="page-title">Checkout &amp; Pengiriman</h1>
    <p class="page-subtitle">Lengkapi alamat untuk menghitung ongkir otomatis, lalu pilih COD Surabaya atau Pembayaran Online.</p>

    <!-- Langkah Checkout (§4.2) -->
    <ol v-if="!completedOrder && cart.items.length > 0" class="checkout-steps" aria-label="Tahapan checkout">
      <li :class="{ active: currentCheckoutStep >= 1 }">
        <span class="step-num">1</span>
        <span>Alamat</span>
      </li>
      <li :class="{ active: currentCheckoutStep >= 2 }">
        <span class="step-num">2</span>
        <span>Pengiriman</span>
      </li>
      <li :class="{ active: currentCheckoutStep >= 3 }">
        <span class="step-num">3</span>
        <span>Pembayaran</span>
      </li>
    </ol>

    <!-- Sukses -->
    <div v-if="completedOrder && !showPaymentModal" class="surface-card checkout-completed-card">
      <div class="completed-check-icon" aria-hidden="true">
        <AppIcon name="check" :size="28" />
      </div>
      <h2>
        {{ completedOrder.payment_method === 'cod'
          ? 'Pesanan COD Surabaya Berhasil Dibuat!'
          : 'Pembayaran Berhasil & Pesanan Diproses!'
        }}
      </h2>
      <p>
        Kode pesanan Anda: <strong class="tabular-nums">{{ completedOrder.order_code }}</strong> · Total
        <strong class="tabular-nums">{{ formatRupiah(completedOrder.total_amount ?? completedOrder.total ?? 0) }}</strong>.
      </p>
      <div class="completed-actions">
        <RouterLink
          :to="{ name: 'order-track', query: { code: completedOrder.order_code } }"
          class="button button-primary"
        >
          <span>Lacak Status Pesanan</span>
          <AppIcon name="arrow-right" :size="17" />
        </RouterLink>
        <RouterLink to="/products" class="button button-outline">Belanja Produk Lainnya</RouterLink>
      </div>
    </div>

    <AppEmptyState
      v-else-if="cart.items.length === 0 && !showPaymentModal"
      icon="cart"
      title="Keranjang Anda masih kosong"
      description="Pilih produk terlebih dahulu di katalog kami sebelum melakukan checkout."
      action-label="Buka Katalog Produk"
      action-to="/products"
    />

    <template v-else>
      <div v-if="infoMessage" class="notice-message notice-success checkout-banner" role="status">{{ infoMessage }}</div>

      <div v-if="hasPendingOnlineOrder && !showPaymentModal" class="surface-card pending-order-banner" role="status">
        <div class="pending-banner-copy">
          <strong>
            <AppIcon name="clock" :size="18" />
            <span>Menunggu Pembayaran: {{ activeOrder.order_code }}</span>
          </strong>
          <p>
            Tagihan {{ formatRupiah(activeOrder.total_amount ?? activeOrder.total ?? 0) }} belum selesai dibayar.
            Anda dapat melanjutkan pembayaran atau membatalkan pesanan ini.
          </p>
        </div>
        <div class="pending-banner-actions">
          <button class="button button-primary" type="button" @click="showPaymentModal = true">
            <AppIcon name="credit-card" :size="17" />
            <span>Lanjutkan Pembayaran</span>
          </button>
          <button
            class="button button-danger-outline"
            type="button"
            :disabled="isCancellingPending"
            @click="handleCancelPendingOrder"
          >
            {{ isCancellingPending ? 'Membatalkan…' : 'Batalkan Pesanan' }}
          </button>
        </div>
      </div>

      <div class="checkout-layout">
        <form id="checkout-form" class="surface-card checkout-form" novalidate @submit.prevent="submitCheckout">
          <h2>1. Penerima &amp; Alamat Tujuan</h2>

          <div class="form-row">
            <div class="form-group">
              <label for="checkout-name">Nama Lengkap Penerima <span class="req" aria-hidden="true">*</span></label>
              <input
                id="checkout-name"
                name="customer_name"
                v-model="buyer.name"
                type="text"
                autocomplete="name"
                required
                class="form-control"
                :class="{ 'input-error': errors.name }"
                :aria-invalid="errors.name ? 'true' : 'false'"
                :aria-describedby="errors.name ? 'checkout-name-error' : undefined"
                placeholder="Contoh: Nadia Safitri"
                @blur="validateField('name')"
                @input="errors.name = ''"
              />
              <span v-if="errors.name" id="checkout-name-error" class="field-error-text">{{ errors.name }}</span>
            </div>

            <div class="form-group">
              <label for="checkout-phone">Nomor WhatsApp Aktif <span class="req" aria-hidden="true">*</span></label>
              <input
                id="checkout-phone"
                name="customer_phone"
                v-model="buyer.phone"
                type="tel"
                inputmode="tel"
                autocomplete="tel"
                required
                class="form-control"
                :class="{ 'input-error': errors.phone }"
                :aria-invalid="errors.phone ? 'true' : 'false'"
                :aria-describedby="errors.phone ? 'checkout-phone-error' : undefined"
                placeholder="0813xxxxxxxx"
                @blur="validateField('phone')"
                @input="errors.phone = ''"
              />
              <span v-if="errors.phone" id="checkout-phone-error" class="field-error-text">{{ errors.phone }}</span>
            </div>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label for="checkout-province">Provinsi <span class="req" aria-hidden="true">*</span></label>
              <select
                id="checkout-province"
                name="destination_province"
                v-model="buyer.province"
                required
                :disabled="loadingZones || !provinces.length"
                class="form-control"
                :class="{ 'input-error': errors.province }"
                :aria-invalid="errors.province ? 'true' : 'false'"
                :aria-describedby="errors.province ? 'checkout-province-error' : undefined"
                @change="handleProvinceChange"
              >
                <option value="" disabled>{{ loadingZones ? 'Memuat zona…' : 'Pilih provinsi' }}</option>
                <option v-for="prov in provinces" :key="prov" :value="prov">{{ prov }}</option>
              </select>
              <span v-if="errors.province" id="checkout-province-error" class="field-error-text">{{ errors.province }}</span>
            </div>

            <div class="form-group">
              <label for="checkout-city">Kota / Kabupaten <span class="req" aria-hidden="true">*</span></label>
              <select
                id="checkout-city"
                name="shipping_city"
                v-model="buyer.city"
                required
                :disabled="!buyer.province"
                class="form-control"
                :class="{ 'input-error': errors.city }"
                :aria-invalid="errors.city ? 'true' : 'false'"
                :aria-describedby="errors.city ? 'checkout-city-error' : undefined"
                @change="handleCityChange"
              >
                <option value="" disabled>Pilih kota / kabupaten</option>
                <option v-for="city in cities" :key="city" :value="city">
                  {{ city }}{{ city.toLowerCase().includes('surabaya') ? ' (Tersedia COD)' : ' (Online Only)' }}
                </option>
              </select>
              <span v-if="errors.city" id="checkout-city-error" class="field-error-text">{{ errors.city }}</span>
            </div>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label for="checkout-district">Kecamatan <span class="req" aria-hidden="true">*</span></label>
              <select
                id="checkout-district"
                name="shipping_district"
                v-model="buyer.district"
                required
                :disabled="!buyer.city"
                class="form-control"
                :class="{ 'input-error': errors.district }"
                :aria-invalid="errors.district ? 'true' : 'false'"
                :aria-describedby="errors.district ? 'checkout-district-error' : undefined"
                @change="handleDistrictChange"
              >
                <option value="" disabled>Pilih kecamatan</option>
                <option v-for="dist in districts" :key="dist" :value="dist">
                  {{ dist === NO_DETAIL ? 'Semua kecamatan' : dist }}
                </option>
              </select>
              <span v-if="errors.district" id="checkout-district-error" class="field-error-text">{{ errors.district }}</span>
            </div>

            <div class="form-group">
              <label for="checkout-postalCode">Kode Pos <span class="req" aria-hidden="true">*</span></label>
              <select
                id="checkout-postalCode"
                name="shipping_postal_code"
                v-model="buyer.postalCode"
                required
                :disabled="!buyer.district"
                class="form-control"
                :class="{ 'input-error': errors.postalCode }"
                :aria-invalid="errors.postalCode ? 'true' : 'false'"
                :aria-describedby="errors.postalCode ? 'checkout-postalCode-error' : undefined"
                @change="errors.postalCode = ''"
              >
                <option value="" disabled>Pilih kode pos</option>
                <option v-for="pc in postalCodes" :key="pc" :value="pc">
                  {{ pc === NO_DETAIL ? 'Semua kode pos' : pc }}
                </option>
              </select>
              <span v-if="errors.postalCode" id="checkout-postalCode-error" class="field-error-text">{{ errors.postalCode }}</span>
            </div>
          </div>

          <div class="form-group">
            <label for="checkout-address">Alamat Lengkap (Jalan, RT/RW, No. Rumah) <span class="req" aria-hidden="true">*</span></label>
            <textarea
              id="checkout-address"
              name="shipping_address"
              v-model="buyer.address"
              autocomplete="street-address"
              required
              class="form-control"
              :class="{ 'input-error': errors.address }"
              :aria-invalid="errors.address ? 'true' : 'false'"
              :aria-describedby="errors.address ? 'checkout-address-error' : undefined"
              rows="2"
              placeholder="Jl. Manyar Kertajaya No. 45, RT 02 / RW 05"
              @blur="validateField('address')"
              @input="errors.address = ''"
            ></textarea>
            <span v-if="errors.address" id="checkout-address-error" class="field-error-text">{{ errors.address }}</span>
          </div>

          <div class="form-group">
            <label for="checkout-notes">Catatan untuk Penjual / Kurir (Opsional)</label>
            <input
              id="checkout-notes"
              name="notes"
              v-model="buyer.notes"
              type="text"
              class="form-control"
              placeholder="Contoh: Titipkan di pos satpam"
            />
          </div>

          <h2>2. Pilihan Kurir &amp; Ongkos Kirim</h2>

          <div class="shipping-card">
            <div class="form-group no-margin">
              <label for="checkout-service">Layanan Pengiriman <span class="req" aria-hidden="true">*</span></label>
              <select
                id="checkout-service"
                name="service"
                v-model="selectedOptionKey"
                required
                :disabled="!selectedZone || loadingRates || !quote?.options?.length"
                class="form-control"
                :class="{ 'input-error': errors.service }"
                :aria-invalid="errors.service ? 'true' : 'false'"
                :aria-describedby="errors.service ? 'checkout-service-error' : undefined"
                @change="errors.service = ''"
              >
                <option value="" disabled>
                  {{ loadingRates ? 'Menghitung ongkos kirim…' : (!selectedZone ? 'Pilih zona tujuan terlebih dahulu' : 'Pilih layanan kurir') }}
                </option>
                <option
                  v-for="opt in quote?.options || []"
                  :key="`${opt.courier}:${opt.service}`"
                  :value="`${opt.courier}|${opt.service}`"
                >
                  {{ opt.courier }} {{ opt.service }} — {{ formatRupiah(opt.cost) }} (Est. {{ opt.etd_min_days }}–{{ opt.etd_max_days }} hari · {{ opt.billable_weight_kg }} kg)
                </option>
              </select>
              <span v-if="errors.service" id="checkout-service-error" class="field-error-text">{{ errors.service }}</span>
            </div>

            <p v-if="loadingRates" class="shipping-hint" role="status">Menghitung berat paket dan tarif ongkir otomatis…</p>
            <p v-else-if="shippingError" class="field-error-text" role="alert">{{ shippingError }}</p>
            <p v-else-if="selectedRate" class="shipping-meta-note">
              <AppIcon name="package" :size="17" />
              <span>
                Berat aktual: <strong class="tabular-nums">{{ formatNumber(quote?.weight_grams) }} g</strong> · Berat tagihan:
                <strong class="tabular-nums">{{ selectedRate.billable_weight_kg }} kg</strong> · Estimasi:
                <strong class="tabular-nums">{{ selectedRate.etd_min_days }}–{{ selectedRate.etd_max_days }} hari</strong>
              </span>
            </p>
          </div>

          <h2>3. Pilihan Metode Pembayaran</h2>

          <div class="payment-method-card" :class="{ 'disabled-method': !isSurabaya, active: method === 'cod' }">
            <label class="radio-label">
              <input v-model="method" name="payment_method" type="radio" value="cod" :disabled="!isSurabaya" />
              <div class="method-text">
                <div class="method-title-row">
                  <strong>Cash on Delivery (COD Surabaya)</strong>
                  <span class="stock-pill" :class="isSurabaya ? 'pill-ready' : 'pill-empty'">
                    <AppIcon v-if="isSurabaya" name="check" :size="13" />
                    <span>{{ isSurabaya ? 'Wilayah Surabaya Didukung' : 'Khusus Kota Surabaya' }}</span>
                  </span>
                </div>
                <p class="method-desc">Bayar tunai kepada kurir saat pesanan tiba di wilayah Kota Surabaya.</p>
                <p v-if="!isSurabaya" class="alert-warning" role="status">
                  <AppIcon name="alert-triangle" :size="16" />
                  <span>
                    Pengiriman ke <strong>{{ buyer.city || 'wilayah ini' }}</strong> berada di luar jangkauan COD Surabaya. Gunakan <strong>Pembayaran Online</strong>.
                  </span>
                </p>
              </div>
            </label>
          </div>

          <div class="payment-method-card" :class="{ active: method === 'online' }">
            <label class="radio-label">
              <input v-model="method" name="payment_method" type="radio" value="online" />
              <div class="method-text">
                <div class="method-title-row">
                  <strong>Pembayaran Online (Otomatis)</strong>
                  <span class="stock-pill pill-info">Midtrans Gateway</span>
                </div>
                <p class="method-desc">QRIS, Virtual Account Bank (BCA, BNI, BRI, Mandiri), dan E-Wallet.</p>
              </div>
            </label>

            <fieldset v-if="method === 'online'" class="online-channels-wrap">
              <legend class="sub-label">Pilih Channel Pembayaran:</legend>

              <div class="channel-grid">
                <label class="channel-option" :class="{ selected: onlineChannel === 'qris' }">
                  <input v-model="onlineChannel" name="payment_channel" type="radio" value="qris" />
                  <span class="channel-name">QRIS (Semua E-Wallet)</span>
                  <small>GoPay, OVO, DANA, ShopeePay</small>
                </label>

                <label class="channel-option" :class="{ selected: onlineChannel === 'bca_va' }">
                  <input v-model="onlineChannel" name="payment_channel" type="radio" value="bca_va" />
                  <span class="channel-name">BCA Virtual Account</span>
                  <small>Verifikasi otomatis 24 jam</small>
                </label>

                <label class="channel-option" :class="{ selected: onlineChannel === 'bni_va' }">
                  <input v-model="onlineChannel" name="payment_channel" type="radio" value="bni_va" />
                  <span class="channel-name">BNI Virtual Account</span>
                  <small>ATM / Mobile Banking</small>
                </label>

                <label class="channel-option" :class="{ selected: onlineChannel === 'bri_va' }">
                  <input v-model="onlineChannel" name="payment_channel" type="radio" value="bri_va" />
                  <span class="channel-name">BRI Virtual Account (BRIVA)</span>
                  <small>BRImo &amp; ATM</small>
                </label>

                <label class="channel-option" :class="{ selected: onlineChannel === 'mandiri_va' }">
                  <input v-model="onlineChannel" name="payment_channel" type="radio" value="mandiri_va" />
                  <span class="channel-name">Mandiri Bill Payment</span>
                  <small>Livin' by Mandiri</small>
                </label>

                <label class="channel-option" :class="{ selected: onlineChannel === 'gopay' }">
                  <input v-model="onlineChannel" name="payment_channel" type="radio" value="gopay" />
                  <span class="channel-name">GoPay / GoPay Later</span>
                  <small>Direct Deeplink</small>
                </label>
              </div>
            </fieldset>
          </div>

          <p v-if="errorMessage" class="notice-message notice-error" role="alert">{{ errorMessage }}</p>

          <button class="button button-primary button-checkout-desktop" type="submit" :disabled="isSubmitting">
            {{ isSubmitting
              ? 'Memproses Pesanan…'
              : (method === 'cod'
                ? `Konfirmasi Pesanan COD — ${formatRupiah(grandTotalAmount)}`
                : `Bayar Online — ${formatRupiah(grandTotalAmount)}`)
            }}
          </button>
        </form>

        <aside class="surface-card order-summary">
          <h2>Ringkasan Pesanan</h2>
          <p class="summary-count tabular-nums">{{ cart.totalItems }} item dalam keranjang</p>

          <div class="summary-items-list">
            <div v-for="item in cart.items" :key="item.cartKey || item.id" class="summary-line">
              <div class="summary-item-copy">
                <span class="item-name">{{ item.name }}</span>
                <small v-if="item.variantName" class="item-sub">Varian: {{ item.variantName }}</small>
                <span v-if="item.is_preorder_item" class="stock-pill pill-preorder po-chip">
                  Pre-Order{{ item.preorder_estimate_days ? ` · Est. ${item.preorder_estimate_days} hari` : '' }}
                </span>
                <small class="item-qty tabular-nums">Qty: {{ item.quantity }} pcs</small>
              </div>
              <strong class="tabular-nums">{{ formatRupiah(item.price * item.quantity) }}</strong>
            </div>
          </div>

          <div v-if="hasPreorderItems" class="checkout-po-note" role="note">
            <AppIcon name="clock" :size="17" />
            <p>
              Pesanan ini memuat produk <strong>Pre-Order</strong> dengan estimasi penyiapan{{ maxPreorderDays ? ` hingga ${maxPreorderDays} hari` : '' }} sebelum pengiriman.
            </p>
          </div>

          <div class="summary-calculation">
            <div class="summary-sub-line">
              <span>Subtotal Produk</span>
              <span class="tabular-nums">{{ formatRupiah(subtotalAmount) }}</span>
            </div>
            <div v-if="quote" class="summary-sub-line">
              <span>Berat Aktual</span>
              <span class="tabular-nums">{{ formatNumber(quote.weight_grams) }} g</span>
            </div>
            <div v-if="selectedRate" class="summary-sub-line">
              <span>Berat Tagihan ({{ selectedRate.courier }})</span>
              <span class="tabular-nums">{{ selectedRate.billable_weight_kg }} kg</span>
            </div>
            <div class="summary-sub-line">
              <span>Ongkos Kirim{{ selectedRate ? ` (${selectedRate.courier} ${selectedRate.service})` : '' }}</span>
              <strong v-if="selectedRate && shippingCostAmount > 0" class="tabular-nums">{{ formatRupiah(shippingCostAmount) }}</strong>
              <span v-else-if="selectedRate && shippingCostAmount === 0" class="free-shipping">GRATIS</span>
              <span v-else>{{ loadingRates ? 'Menghitung…' : 'Pilih zona & kurir' }}</span>
            </div>
            <small v-if="selectedRate" class="weight-rule-note">
              Pembulatan per {{ formatWeightKg(selectedRate.rounding_step_grams) }} kg, min. {{ formatWeightKg(selectedRate.min_billable_weight_grams) }} kg.
            </small>
            <div class="summary-total">
              <span>Total Pembayaran</span>
              <strong class="total-amount tabular-nums">{{ formatRupiah(grandTotalAmount) }}</strong>
            </div>
          </div>

          <div class="security-note">
            <span class="security-title">
              <AppIcon name="lock" :size="16" />
              <strong>Transaksi Aman &amp; Terenkripsi</strong>
            </span>
            <small>Ongkir dihitung otomatis oleh server · Midtrans Gateway &amp; COD Surabaya</small>
          </div>
        </aside>
      </div>

      <!-- Sticky Bottom Bar di HP (< 1024px) -->
      <div v-if="!completedOrder && cart.items.length > 0 && !showPaymentModal" class="checkout-sticky-bar">
        <div class="checkout-sticky-meta">
          <span>Total bayar</span>
          <strong class="tabular-nums">{{ formatRupiah(grandTotalAmount) }}</strong>
        </div>
        <button
          type="submit"
          form="checkout-form"
          class="button button-primary"
          :disabled="isSubmitting"
        >
          {{ isSubmitting ? 'Memproses…' : (method === 'cod' ? 'Konfirmasi COD' : 'Bayar Online') }}
        </button>
      </div>
    </template>

    <PaymentModal
      v-if="showPaymentModal && activeOrder && activePayment"
      :order="activeOrder"
      :payment="activePayment"
      @close="handleClosePaymentModal"
      @payment-success="handlePaymentSuccess"
    />
  </section>
</template>

<style scoped>
.checkout-banner {
  margin-bottom: var(--s-4);
}

.checkout-steps {
  list-style: none;
  margin: 0 0 var(--s-5);
  padding: 0;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--s-2);
}

.checkout-steps li {
  display: flex;
  align-items: center;
  gap: var(--s-2);
  padding: var(--s-2) var(--s-3);
  border: 1px solid var(--c-border);
  border-radius: var(--r-md);
  background: var(--c-surface);
  color: var(--c-text-2);
  font-size: var(--fs-13);
  font-weight: 600;
}

.checkout-steps li.active {
  border-color: var(--c-primary);
  background: var(--c-primary-soft);
  color: var(--c-text);
}

.step-num {
  width: 24px;
  height: 24px;
  border-radius: var(--r-pill);
  background: var(--c-border);
  color: var(--c-text);
  display: grid;
  place-items: center;
  font-size: var(--fs-12);
  font-weight: 700;
  flex: 0 0 auto;
}

.checkout-steps li.active .step-num {
  background: var(--c-primary);
  color: var(--c-on-primary);
}

.checkout-completed-card {
  max-width: 560px;
  margin: var(--s-4) auto;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--s-3);
}

.completed-check-icon {
  width: 56px;
  height: 56px;
  border-radius: var(--r-pill);
  background: var(--c-success-soft);
  color: var(--c-success);
  display: grid;
  place-items: center;
}

.checkout-completed-card h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: var(--fs-24);
  color: var(--c-text);
}

.checkout-completed-card p {
  margin: 0;
  font-size: var(--fs-16);
  color: var(--c-text-2);
}

.completed-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--s-3);
  margin-top: var(--s-2);
}

.pending-order-banner {
  margin-bottom: var(--s-5);
  border-color: #efd8b0;
  background: var(--c-warning-soft);
  display: flex;
  flex-direction: column;
  gap: var(--s-3);
}

@media (min-width: 768px) {
  .pending-order-banner {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
}

.pending-banner-copy strong {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--c-warning);
  font-size: var(--fs-16);
}

.pending-banner-copy p {
  margin: var(--s-1) 0 0;
  font-size: var(--fs-14);
  color: var(--c-text);
}

.pending-banner-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s-2);
}

.checkout-layout {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--s-6);
  align-items: start;
}

@media (min-width: 1024px) {
  .checkout-layout {
    grid-template-columns: 8fr 4fr;
    gap: var(--s-8);
  }
}

.checkout-form {
  display: flex;
  flex-direction: column;
  gap: var(--s-4);
}

.checkout-form h2 {
  margin: var(--s-2) 0 0;
  font-family: var(--font-display);
  font-size: var(--fs-20);
  color: var(--c-text);
}

.checkout-form h2:first-child {
  margin-top: 0;
}

.form-row {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--s-4);
}

@media (min-width: 768px) {
  .form-row {
    grid-template-columns: 1fr 1fr;
  }
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.form-group.no-margin {
  margin-bottom: 0;
}

.form-group label {
  font-size: var(--fs-14);
  font-weight: 600;
  color: var(--c-text);
}

.req {
  color: var(--c-danger);
}

.shipping-card {
  padding: var(--s-4);
  border: 1px solid var(--c-border);
  border-radius: var(--r-md);
  background: var(--c-bg);
  display: flex;
  flex-direction: column;
  gap: var(--s-3);
}

.shipping-hint {
  margin: 0;
  font-size: var(--fs-13);
  color: var(--c-text-2);
}

.shipping-meta-note {
  margin: 0;
  display: flex;
  align-items: flex-start;
  gap: var(--s-2);
  font-size: var(--fs-13);
  color: var(--c-text-2);
  line-height: 1.5;
}

.payment-method-card {
  padding: var(--s-4);
  border: 1px solid var(--c-border);
  border-radius: var(--r-md);
  background: var(--c-surface);
  transition: border-color var(--dur-1) var(--ease), background-color var(--dur-1) var(--ease);
}

.payment-method-card.active {
  border-color: var(--c-primary);
  background: var(--c-surface-2);
}

.payment-method-card.disabled-method {
  opacity: 0.72;
}

.radio-label {
  display: flex;
  align-items: flex-start;
  gap: var(--s-3);
  cursor: pointer;
}

.radio-label input[type='radio'] {
  width: 20px;
  height: 20px;
  margin-top: 2px;
  accent-color: var(--c-primary);
  flex: 0 0 auto;
}

.method-text {
  flex: 1 1 auto;
  min-width: 0;
}

.method-title-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--s-2);
}

.method-title-row strong {
  font-size: var(--fs-16);
  color: var(--c-text);
}

.method-desc {
  margin: var(--s-1) 0 0;
  font-size: var(--fs-14);
  color: var(--c-text-2);
}

.alert-warning {
  margin: var(--s-2) 0 0;
  padding: var(--s-2) var(--s-3);
  border-radius: var(--r-sm);
  background: var(--c-warning-soft);
  color: var(--c-warning);
  font-size: var(--fs-13);
  display: flex;
  align-items: flex-start;
  gap: 6px;
}

.online-channels-wrap {
  margin: var(--s-4) 0 0;
  padding: var(--s-4) 0 0;
  border: 0;
  border-top: 1px solid var(--c-border);
}

.sub-label {
  padding: 0;
  margin-bottom: var(--s-3);
  font-size: var(--fs-14);
  font-weight: 700;
  color: var(--c-text);
}

.channel-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--s-2);
}

@media (min-width: 480px) {
  .channel-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.channel-option {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: var(--s-3);
  border: 1px solid var(--c-border);
  border-radius: var(--r-md);
  background: var(--c-surface);
  cursor: pointer;
}

.channel-option input {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}

.channel-option.selected {
  border-color: var(--c-primary);
  background: var(--c-primary-soft);
}

.channel-name {
  font-size: var(--fs-14);
  font-weight: 700;
  color: var(--c-text);
}

.channel-option small {
  font-size: var(--fs-12);
  color: var(--c-text-2);
}

.button-checkout-desktop {
  display: none;
}

@media (min-width: 1024px) {
  .button-checkout-desktop {
    display: inline-flex;
    width: 100%;
  }
}

/* Summary Aside */
.order-summary {
  display: flex;
  flex-direction: column;
  gap: var(--s-3);
}

@media (min-width: 1024px) {
  .order-summary {
    position: sticky;
    top: calc(var(--header-h) + var(--s-6));
  }
}

.order-summary h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: var(--fs-20);
  color: var(--c-text);
}

.summary-count {
  margin: 0;
  font-size: var(--fs-13);
  color: var(--c-text-2);
}

.summary-items-list {
  display: flex;
  flex-direction: column;
  gap: var(--s-2);
  border-top: 1px solid var(--c-border);
  border-bottom: 1px solid var(--c-border);
  padding: var(--s-3) 0;
}

.summary-line {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: var(--s-3);
  font-size: var(--fs-14);
}

.summary-item-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.item-name {
  font-weight: 600;
  color: var(--c-text);
}

.item-sub,
.item-qty {
  font-size: var(--fs-12);
  color: var(--c-text-2);
}

.po-chip {
  width: fit-content;
  margin-top: 2px;
}

.checkout-po-note {
  display: flex;
  align-items: flex-start;
  gap: var(--s-2);
  padding: var(--s-3);
  border-radius: var(--r-md);
  background: var(--c-warning-soft);
  color: var(--c-warning);
  font-size: var(--fs-13);
  line-height: 1.5;
}

.checkout-po-note p {
  margin: 0;
}

.summary-calculation {
  display: flex;
  flex-direction: column;
  gap: var(--s-2);
}

.summary-sub-line {
  display: flex;
  justify-content: space-between;
  gap: var(--s-3);
  font-size: var(--fs-14);
  color: var(--c-text-2);
}

.summary-sub-line strong {
  color: var(--c-text);
}

.free-shipping {
  font-weight: 700;
  color: var(--c-success);
}

.weight-rule-note {
  font-size: var(--fs-12);
  color: var(--c-text-2);
}

.summary-total {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: var(--s-2);
  padding-top: var(--s-3);
  border-top: 1px solid var(--c-border);
  font-size: var(--fs-16);
}

.total-amount {
  font-size: var(--fs-20);
  color: var(--c-primary);
}

.security-note {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: var(--s-3);
  border-radius: var(--r-md);
  background: var(--c-surface-2);
}

.security-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: var(--fs-13);
  color: var(--c-text);
}

.security-note small {
  font-size: var(--fs-12);
  color: var(--c-text-2);
}

/* Sticky Bottom Bar Mobile */
.checkout-sticky-bar {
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
  .checkout-sticky-bar {
    display: none;
  }
}

.checkout-sticky-meta {
  display: flex;
  flex-direction: column;
}

.checkout-sticky-meta span {
  font-size: var(--fs-12);
  color: var(--c-text-2);
}

.checkout-sticky-meta strong {
  font-size: var(--fs-18);
  color: var(--c-primary);
}
</style>
