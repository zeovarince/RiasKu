<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppEmptyState from '@/components/AppEmptyState.vue'
import AppErrorState from '@/components/AppErrorState.vue'
import AppIcon from '@/components/AppIcon.vue'
import AppSkeleton from '@/components/AppSkeleton.vue'
import PaymentModal from '@/components/PaymentModal.vue'
import { useAuthStore } from '@/stores/auth'
import { useCartStore } from '@/stores/cart'
import { cancelOrder, completeOrder, getMyOrders, getOrderStatus } from '@/services/checkoutService'
import { createPaymentIntent, syncPaymentStatus } from '@/services/paymentService'
import { formatRupiah } from '@/utils/currency'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const cart = useCartStore()

const isCustomerLoggedIn = computed(() => {
  return auth.isAuthenticated && auth.user?.account_type === 'pelanggan'
})

const orderCodeInput = ref('')
const isLoading = ref(false)
const order = ref(null)
const notFound = ref(false)
const errorMessage = ref('')
const showPaymentModal = ref(false)

const myOrders = ref([])
const loadingMyOrders = ref(false)
const myOrderStatusFilter = ref('all')
const myOrderIds = computed(() => new Set(myOrders.value.map((o) => o.order_code)))

const isCompletingOrder = ref(false)
const isOpeningPayment = ref(false)
const isCancellingOrder = ref(false)
const completeFeedback = ref('')
const copyResiFeedback = ref('')

const filteredMyOrders = computed(() => {
  if (myOrderStatusFilter.value === 'all') return myOrders.value
  return myOrders.value.filter((o) => resolveStatus(o) === myOrderStatusFilter.value)
})

function resolveStatus(target) {
  const raw = String(target?.order_status || target?.status || 'menunggu_pembayaran').toLowerCase()
  if (raw === 'pending') {
    return target?.payment_method === 'cod' ? 'diproses' : 'menunggu_pembayaran'
  }
  return raw
}

function formatStatusLabel(status) {
  const map = {
    menunggu_pembayaran: 'Menunggu Pembayaran',
    diproses: 'Diproses',
    dikirim: 'Dikirim',
    selesai: 'Selesai',
    dibatalkan: 'Dibatalkan',
  }
  return map[status] || String(status || '').replaceAll('_', ' ')
}

function statusPillClass(status) {
  if (status === 'selesai') return 'pill-ready'
  if (status === 'dikirim' || status === 'diproses') return 'pill-info'
  if (status === 'dibatalkan') return 'pill-empty'
  return 'pill-preorder'
}

const effectiveStatus = computed(() => resolveStatus(order.value))

const isCod = computed(() => {
  return order.value?.payment_method === 'cod' || order.value?.payment_channel === 'cash'
})

const isPaid = computed(() => {
  return ['dibayar', 'lunas', 'settlement'].includes(order.value?.payment_status)
})

const isSurabaya = computed(() => {
  return String(order.value?.shipping_city || order.value?.destination_city || '').toLowerCase().includes('surabaya')
})

const totalProductAmount = computed(() => {
  return Number(order.value?.total_product_amount ?? order.value?.subtotal ?? 0)
})

const shippingCost = computed(() => {
  return Number(order.value?.shipping_cost ?? 0)
})

const totalAmount = computed(() => {
  return Number(order.value?.total_amount ?? order.value?.total ?? 0)
})

const isOrderOwner = computed(() => {
  if (!isCustomerLoggedIn.value || !order.value) return false
  return myOrderIds.value.has(order.value.order_code) || order.value.pelanggan_id === auth.user?.id
})

const canCompleteOrder = computed(() => {
  if (!isOrderOwner.value) return false
  if (effectiveStatus.value !== 'dikirim') return false
  if (isCod.value && !isPaid.value) return false
  return true
})

const orderTimelineStep = computed(() => {
  if (!order.value) return 1
  const s = effectiveStatus.value
  if (s === 'dibatalkan') return 0
  if (s === 'menunggu_pembayaran') return isPaid.value ? 2 : 1
  if (s === 'diproses') return 3
  if (s === 'dikirim') return 4
  if (s === 'selesai') return 5
  return 2
})

const timelineSteps = computed(() => [
  { num: 1, label: 'Pesanan Dibuat' },
  { num: 2, label: isCod.value ? 'Konfirmasi COD' : 'Pembayaran' },
  { num: 3, label: 'Sedang Diproses' },
  { num: 4, label: 'Pengiriman' },
  { num: 5, label: 'Selesai' },
])

const cancellationNote = computed(() => {
  const logs = order.value?.status_logs || []
  const cancelLog = [...logs].reverse().find((l) => l.to_status === 'dibatalkan')
  return cancelLog?.note || 'Pesanan ini telah dibatalkan.'
})

function formatDateTime(isoString) {
  if (!isoString) return '-'
  try {
    const d = new Date(isoString)
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d)
  } catch {
    return isoString
  }
}

async function fetchMyOrders() {
  if (!isCustomerLoggedIn.value) {
    myOrders.value = []
    return
  }
  loadingMyOrders.value = true
  try {
    const res = await getMyOrders()
    myOrders.value = Array.isArray(res?.data) ? res.data : []
  } catch {
    myOrders.value = []
  } finally {
    loadingMyOrders.value = false
  }
}

async function searchOrder(code) {
  const queryCode = (code || orderCodeInput.value || '').trim()
  if (!queryCode) return

  isLoading.value = true
  notFound.value = false
  errorMessage.value = ''
  completeFeedback.value = ''
  order.value = null

  try {
    const res = await getOrderStatus(queryCode)
    const data = res.data?.data || res.data || res.order || res
    if (data && (data.order_code || data.code)) {
      order.value = {
        ...data,
        order_code: data.order_code || data.code,
        customer_name: data.customer_name || data.recipient_name,
        customer_phone: data.customer_phone || data.recipient_phone,
        shipping_city: data.shipping_city || data.destination_city,
        shipping_courier: data.shipping_courier || [data.courier, data.courier_service].filter(Boolean).join(' '),
        items: data.items || [],
        status_logs: data.status_logs || [],
        payment: data.payment || data.latest_pembayaran || null,
      }
      orderCodeInput.value = order.value.order_code

      if (route.query.code !== order.value.order_code) {
        router.replace({ query: { code: order.value.order_code } })
      }
    } else {
      notFound.value = true
    }
  } catch (err) {
    if (err.response?.status === 404) {
      notFound.value = true
    } else {
      errorMessage.value = err.response?.data?.message || err.message || 'Gagal memuat informasi pesanan.'
    }
  } finally {
    isLoading.value = false
  }
}

async function openPaymentModal() {
  if (!order.value || !isOrderOwner.value || isOpeningPayment.value) return
  isOpeningPayment.value = true
  try {
    const freshPayment = await createPaymentIntent(
      order.value.order_code || order.value.id,
      order.value.payment_channel || 'qris',
    )
    if (freshPayment) {
      order.value = { ...order.value, payment: freshPayment }
    }
  } catch {
    // Tetap buka modal
  } finally {
    isOpeningPayment.value = false
    if (order.value?.payment) {
      showPaymentModal.value = true
    }
  }
}

async function handleCancelOrder() {
  if (!order.value?.order_code || isCancellingOrder.value) return
  if (!confirm(`Batalkan pesanan ${order.value.order_code}? Stok produk akan dikembalikan.`)) return

  isCancellingOrder.value = true
  errorMessage.value = ''
  completeFeedback.value = ''
  try {
    const res = await cancelOrder(order.value.order_code)
    completeFeedback.value = res?.message || 'Pesanan berhasil dibatalkan.'
    await Promise.all([searchOrder(order.value.order_code), fetchMyOrders()])
  } catch (err) {
    errorMessage.value = err.response?.data?.message || 'Gagal membatalkan pesanan.'
  } finally {
    isCancellingOrder.value = false
  }
}

function handlePaymentSuccess() {
  showPaymentModal.value = false
  if (order.value?.order_code) {
    searchOrder(order.value.order_code)
  }
  fetchMyOrders()
  cart.hydrateCart(true).catch(() => {})
}

const isSyncing = ref(false)
const syncFeedback = ref('')

async function handleSyncLiveStatus() {
  if (!order.value?.order_code || isSyncing.value) return
  isSyncing.value = true
  syncFeedback.value = ''
  try {
    const result = await syncPaymentStatus(order.value.order_code)
    syncFeedback.value = result.message || (result.synced
      ? 'Status pembayaran berhasil disinkronkan dari Midtrans.'
      : `Status Midtrans saat ini: ${result.midtrans_status || 'pending'}.`)
    await searchOrder(order.value.order_code)
    fetchMyOrders()
  } catch (err) {
    syncFeedback.value = err.response?.data?.message || 'Gagal memeriksa status ke Midtrans.'
  } finally {
    isSyncing.value = false
  }
}

async function handleCompleteOrder() {
  if (!order.value?.order_code || isCompletingOrder.value) return
  if (!confirm('Konfirmasi bahwa pesanan ini sudah Anda terima dengan baik?')) return

  isCompletingOrder.value = true
  completeFeedback.value = ''
  errorMessage.value = ''
  try {
    const res = await completeOrder(order.value.order_code)
    completeFeedback.value = res?.message || 'Pesanan telah ditandai selesai.'
    await Promise.all([searchOrder(order.value.order_code), fetchMyOrders()])
  } catch (err) {
    errorMessage.value = err.response?.data?.message || 'Gagal menyelesaikan pesanan.'
  } finally {
    isCompletingOrder.value = false
  }
}

async function copyTrackingNumber() {
  if (!order.value?.tracking_number) return
  try {
    await navigator.clipboard.writeText(order.value.tracking_number)
    copyResiFeedback.value = 'Nomor resi disalin'
    setTimeout(() => { copyResiFeedback.value = '' }, 2000)
  } catch {
    copyResiFeedback.value = order.value.tracking_number
  }
}

onMounted(() => {
  fetchMyOrders()
  const codeFromQuery = route.query.code
  if (codeFromQuery) {
    orderCodeInput.value = String(codeFromQuery).trim()
    searchOrder(orderCodeInput.value)
  }
})

watch(() => route.query.code, (newCode) => {
  if (newCode && newCode !== orderCodeInput.value) {
    orderCodeInput.value = String(newCode).trim()
    searchOrder(orderCodeInput.value)
  }
})

watch(isCustomerLoggedIn, (loggedIn) => {
  if (loggedIn) fetchMyOrders()
})
</script>

<template>
  <section class="page-container inner-page narrow-page order-track-page">
    <h1 class="page-title">Cek Status Pesanan</h1>
    <p class="page-subtitle">Lacak progres pengemasan, nomor resi pengiriman, dan rincian pembayaran pesanan RiasKu Anda.</p>

    <!-- Daftar Pesanan Saya (khusus pelanggan yang login) -->
    <div v-if="isCustomerLoggedIn" class="surface-card my-orders-card">
      <div class="my-orders-header">
        <div>
          <h2>Pesanan Saya</h2>
          <p class="my-orders-hint">Pilih pesanan untuk melihat detail &amp; nomor resi.</p>
        </div>
        <select v-model="myOrderStatusFilter" class="form-control my-orders-filter" aria-label="Filter status pesanan saya">
          <option value="all">Semua Status</option>
          <option value="menunggu_pembayaran">Menunggu Pembayaran</option>
          <option value="diproses">Diproses</option>
          <option value="dikirim">Dikirim</option>
          <option value="selesai">Selesai</option>
          <option value="dibatalkan">Dibatalkan</option>
        </select>
      </div>

      <AppSkeleton v-if="loadingMyOrders" variant="list" :count="2" />
      <AppEmptyState
        v-else-if="!filteredMyOrders.length"
        icon="receipt"
        title="Belum ada pesanan"
        :description="myOrderStatusFilter !== 'all' ? 'Tidak ada pesanan dengan status ini.' : 'Anda belum memiliki riwayat pesanan.'"
        action-label="Lihat katalog"
        action-to="/products"
      />
      <div v-else class="my-orders-list">
        <button
          v-for="item in filteredMyOrders"
          :key="item.order_code"
          type="button"
          class="my-order-pill"
          :class="{ active: order?.order_code === item.order_code }"
          @click="searchOrder(item.order_code)"
        >
          <div class="my-order-copy">
            <strong class="tabular-nums">{{ item.order_code }}</strong>
            <span class="tabular-nums">{{ formatDateTime(item.created_at) }} · {{ formatRupiah(item.total_amount ?? item.total ?? 0) }}</span>
          </div>
          <span class="stock-pill" :class="statusPillClass(resolveStatus(item))">
            {{ formatStatusLabel(resolveStatus(item)) }}
          </span>
        </button>
      </div>
    </div>

    <!-- Form Pencarian Kode Pesanan -->
    <form class="surface-card track-form" @submit.prevent="searchOrder()">
      <label for="orderCode" class="track-label">Cari Berdasarkan Kode Pesanan</label>
      <div class="input-with-button">
        <input
          id="orderCode"
          v-model="orderCodeInput"
          class="form-control tabular-nums"
          placeholder="Contoh: RSK-20261121-ABC12"
          required
        />
        <button class="button button-primary" type="submit" :disabled="isLoading">
          <AppIcon name="search" :size="17" />
          <span>{{ isLoading ? 'Mencari…' : 'Cari Pesanan' }}</span>
        </button>
      </div>
    </form>

    <AppSkeleton v-if="isLoading" variant="list" :count="3" />

    <AppEmptyState
      v-else-if="notFound"
      icon="search"
      title="Pesanan tidak ditemukan"
      :description="`Pesanan dengan kode ${orderCodeInput} tidak ditemukan. Periksa kembali huruf dan angka kode pesanan Anda.`"
    />

    <AppErrorState
      v-else-if="errorMessage"
      title="Gagal memuat pesanan"
      :message="errorMessage"
      @retry="searchOrder()"
    />

    <!-- Detail Pesanan -->
    <div v-else-if="order" class="surface-card order-detail-card">
      <header class="order-card-header">
        <div class="order-head-left">
          <div class="order-code-row">
            <strong class="order-code-badge tabular-nums">{{ order.order_code }}</strong>
            <span v-if="order.has_preorder_items" class="stock-pill pill-preorder">
              Pre-Order{{ order.preorder_estimate_days ? ` · Est. ${order.preorder_estimate_days} hari` : '' }}
            </span>
          </div>
          <span class="order-date-text">Dibuat pada {{ formatDateTime(order.created_at) }}</span>
        </div>
        <span class="stock-pill" :class="statusPillClass(effectiveStatus)">
          {{ formatStatusLabel(effectiveStatus) }}
        </span>
      </header>

      <div v-if="completeFeedback" class="notice-message notice-success feedback-alert" role="status">
        <AppIcon name="check-circle" :size="18" />
        <span>{{ completeFeedback }}</span>
      </div>

      <!-- Banner Pembatalan -->
      <div v-if="effectiveStatus === 'dibatalkan'" class="cancelled-order-banner" role="note">
        <strong>
          <AppIcon name="x-circle" :size="18" />
          <span>Pesanan Dibatalkan</span>
        </strong>
        <p>{{ cancellationNote }}</p>
      </div>

      <!-- Stepper Progres (Vertikal di HP, Horizontal di Desktop >= 768px) -->
      <ol v-else class="tracking-stepper" aria-label="Progres pesanan">
        <li
          v-for="step in timelineSteps"
          :key="step.num"
          class="stepper-item"
          :class="{
            completed: orderTimelineStep >= step.num,
            current: orderTimelineStep === step.num,
          }"
        >
          <span class="step-dot tabular-nums">
            <AppIcon v-if="orderTimelineStep > step.num" name="check" :size="15" />
            <span v-else>{{ step.num }}</span>
          </span>
          <span class="step-label">{{ step.label }}</span>
        </li>
      </ol>

      <!-- Konfirmasi Terima Paket -->
      <div v-if="canCompleteOrder" class="complete-order-box">
        <p>Paket Anda berstatus <strong>Dikirim</strong>. Sudah menerima pesanan dengan baik?</p>
        <button
          class="button button-primary"
          type="button"
          :disabled="isCompletingOrder"
          @click="handleCompleteOrder"
        >
          <AppIcon name="check" :size="17" />
          <span>{{ isCompletingOrder ? 'Memproses…' : 'Pesanan Sudah Diterima' }}</span>
        </button>
      </div>

      <!-- Info Pengiriman & Resi Menonjol -->
      <section class="section-box">
        <h3>Informasi Pengiriman</h3>
        <div class="info-grid">
          <div class="info-cell">
            <span class="info-label">Penerima</span>
            <strong>{{ order.customer_name || '-' }}</strong>
            <span class="info-sub tabular-nums">{{ order.customer_phone }}</span>
          </div>

          <div class="info-cell">
            <span class="info-label">Tujuan Pengiriman</span>
            <strong>
              {{ [order.shipping_district ? `Kec. ${order.shipping_district}` : '', order.shipping_city || order.destination_city, order.destination_province, order.shipping_postal_code].filter(Boolean).join(', ') || '-' }}
            </strong>
            <span v-if="isCod && isSurabaya" class="stock-pill pill-info cod-zone-pill">
              <AppIcon name="map-pin" :size="14" />
              <span>Wilayah COD Surabaya</span>
            </span>
          </div>

          <div class="info-cell info-cell-wide">
            <span class="info-label">Ekspedisi &amp; Nomor Resi</span>
            <strong>{{ order.shipping_courier || (isCod ? 'Kurir Toko RiasKu Surabaya' : 'Reguler Courier') }}</strong>
            <span v-if="order.shipping_etd" class="info-sub">Estimasi kirim: {{ order.shipping_etd }}</span>
            <span v-if="order.weight_grams" class="info-sub tabular-nums">Berat paket: {{ order.weight_grams }} g</span>

            <div v-if="order.tracking_number" class="resi-highlight-box">
              <div class="resi-copy-meta">
                <span class="resi-caption">Nomor Resi</span>
                <code class="resi-code tabular-nums">{{ order.tracking_number }}</code>
              </div>
              <button type="button" class="button button-outline button-sm" @click="copyTrackingNumber">
                <AppIcon name="copy" :size="16" />
                <span>{{ copyResiFeedback || 'Salin Resi' }}</span>
              </button>
            </div>
            <span v-else class="info-sub">
              {{ isCod ? 'Pengiriman langsung oleh kurir toko' : 'Nomor resi akan tampil saat pesanan dikirim' }}
            </span>
          </div>
        </div>
      </section>

      <!-- Status Pembayaran -->
      <section class="section-box">
        <div class="payment-box-header">
          <div>
            <h3>Status Pembayaran</h3>
            <p class="method-sub">
              Metode:
              <strong>{{ isCod ? 'Cash on Delivery (COD Surabaya)' : `Online (${(order.payment_channel || 'Midtrans').toUpperCase()})` }}</strong>
            </p>
          </div>
          <span
            class="stock-pill"
            :class="isPaid ? 'pill-ready' : (effectiveStatus === 'dibatalkan' || order.payment_status === 'batal' || order.payment_status === 'kadaluarsa' ? 'pill-empty' : 'pill-preorder')"
          >
            {{ isPaid ? 'Lunas' : (effectiveStatus === 'dibatalkan' ? 'Dibatalkan' : (isCod ? 'Bayar di Tempat (COD)' : 'Menunggu Pembayaran')) }}
          </span>
        </div>

        <div v-if="effectiveStatus === 'dibatalkan'" class="helper-alert helper-alert-danger">
          <p>Transaksi telah dibatalkan. Tidak ada tagihan pembayaran yang aktif untuk pesanan ini.</p>
        </div>

        <div v-else-if="isCod && !isPaid" class="helper-alert helper-alert-info">
          <AppIcon name="map-pin" :size="18" />
          <p>
            <strong>Instruksi COD Surabaya:</strong> Pesanan dikirim oleh kurir toko RiasKu. Siapkan uang pas
            <strong class="tabular-nums">{{ formatRupiah(totalAmount) }}</strong> saat serah terima paket.
          </p>
        </div>

        <div v-else-if="!isPaid && effectiveStatus === 'menunggu_pembayaran'" class="helper-alert helper-alert-warning">
          <p>Pembayaran Anda belum terkonfirmasi. Selesaikan pembayaran agar pesanan segera diproses.</p>
          <div v-if="isOrderOwner" class="online-action-row">
            <button
              v-if="order.payment"
              class="button button-primary"
              type="button"
              :disabled="isOpeningPayment"
              @click="openPaymentModal"
            >
              <AppIcon name="credit-card" :size="17" />
              <span>{{ isOpeningPayment ? 'Memuat Instruksi…' : 'Buka Instruksi Pembayaran' }}</span>
            </button>
            <button
              class="button button-outline"
              type="button"
              :disabled="isSyncing"
              @click="handleSyncLiveStatus"
            >
              <AppIcon name="refresh" :size="17" />
              <span>{{ isSyncing ? 'Memeriksa…' : 'Cek Status Midtrans' }}</span>
            </button>
            <button
              class="button button-danger-outline"
              type="button"
              :disabled="isCancellingOrder"
              @click="handleCancelOrder"
            >
              {{ isCancellingOrder ? 'Membatalkan…' : 'Batalkan Pesanan' }}
            </button>
          </div>
          <p v-else class="owner-hint">
            Masuk dengan akun pemilik pesanan untuk membuka instruksi pembayaran atau memeriksa status.
          </p>
          <p v-if="syncFeedback" class="sync-feedback" role="status">{{ syncFeedback }}</p>
        </div>

        <div v-else-if="isPaid" class="helper-alert helper-alert-success">
          <AppIcon name="check-circle" :size="18" />
          <p>Pembayaran telah diterima dan terverifikasi. Pesanan dilanjutkan sesuai status terkini.</p>
        </div>
      </section>

      <!-- Rincian Produk -->
      <section class="section-box">
        <h3>Daftar Produk Pesanan</h3>
        <div class="items-table">
          <div v-for="item in order.items" :key="item.id" class="item-row">
            <div class="item-details">
              <strong>{{ item.product_name || item.produk?.name || 'Produk RiasKu' }}</strong>
              <span v-if="item.variant_name || item.varian?.name" class="item-meta">
                Varian: {{ item.variant_name || item.varian?.name }}
              </span>
              <span v-if="item.is_preorder" class="stock-pill pill-preorder item-po-badge">
                Pre-Order{{ item.preorder_estimate_days ? ` · Est. ${item.preorder_estimate_days} hari` : '' }}
              </span>
              <span class="item-meta tabular-nums">Jumlah: {{ item.quantity }} pcs</span>
            </div>
            <div class="item-price-calc">
              <span class="unit-price tabular-nums">{{ formatRupiah(item.unit_price ?? 0) }} × {{ item.quantity }}</span>
              <strong class="subtotal-price tabular-nums">
                {{ formatRupiah(item.subtotal ?? item.line_total ?? ((item.unit_price ?? 0) * item.quantity)) }}
              </strong>
            </div>
          </div>
        </div>

        <div class="total-breakdown">
          <div class="breakdown-row">
            <span>Subtotal Produk</span>
            <span class="tabular-nums">{{ formatRupiah(totalProductAmount) }}</span>
          </div>
          <div class="breakdown-row">
            <span>Biaya Pengiriman</span>
            <span v-if="shippingCost > 0" class="tabular-nums">{{ formatRupiah(shippingCost) }}</span>
            <span v-else class="free-text">GRATIS (COD Surabaya)</span>
          </div>
          <div class="breakdown-row total-grand">
            <strong>Total Tagihan</strong>
            <strong class="total-amount tabular-nums">{{ formatRupiah(totalAmount) }}</strong>
          </div>
        </div>
      </section>

      <!-- Riwayat Log Ringkas -->
      <section v-if="order.status_logs?.length" class="section-box">
        <h3>Riwayat Aktivitas</h3>
        <div class="track-logs-list">
          <div v-for="log in order.status_logs" :key="log.id" class="track-log-item">
            <span class="stock-pill" :class="statusPillClass(log.to_status)">
              {{ formatStatusLabel(log.to_status) }}
            </span>
            <div class="track-log-copy">
              <strong>{{ log.note }}</strong>
              <span>
                {{ formatDateTime(log.created_at) }}
                <template v-if="log.tracking_number"> · Resi: <span class="tabular-nums">{{ log.tracking_number }}</span></template>
              </span>
            </div>
          </div>
        </div>
      </section>

      <div class="back-link-wrap">
        <RouterLink to="/products" class="text-link">
          <AppIcon name="arrow-left" :size="16" />
          <span>Belanja Produk Lainnya</span>
        </RouterLink>
      </div>
    </div>

    <PaymentModal
      v-if="showPaymentModal && isOrderOwner && order && order.payment"
      :order="order"
      :payment="order.payment"
      @close="showPaymentModal = false"
      @payment-success="handlePaymentSuccess"
    />
  </section>
</template>

<style scoped>
.order-track-page {
  display: flex;
  flex-direction: column;
  gap: var(--s-4);
}

.my-orders-card {
  display: flex;
  flex-direction: column;
  gap: var(--s-3);
}

.my-orders-header {
  display: flex;
  flex-direction: column;
  gap: var(--s-2);
}

@media (min-width: 768px) {
  .my-orders-header {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
}

.my-orders-header h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: var(--fs-20);
  color: var(--c-text);
}

.my-orders-hint {
  margin: 2px 0 0;
  font-size: var(--fs-13);
  color: var(--c-text-2);
}

.my-orders-filter {
  width: 100%;
}

@media (min-width: 768px) {
  .my-orders-filter {
    width: auto;
    min-width: 210px;
  }
}

.my-orders-list {
  display: flex;
  flex-direction: column;
  gap: var(--s-2);
}

.my-order-pill {
  width: 100%;
  min-height: 56px;
  padding: var(--s-3) var(--s-4);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--s-3);
  border: 1px solid var(--c-border);
  border-radius: var(--r-md);
  background: var(--c-bg);
  text-align: left;
  transition: border-color var(--dur-1) var(--ease), background-color var(--dur-1) var(--ease);
}

.my-order-pill:hover,
.my-order-pill.active {
  border-color: var(--c-primary);
  background: var(--c-surface-2);
}

.my-order-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.my-order-copy strong {
  font-size: var(--fs-14);
  color: var(--c-text);
}

.my-order-copy span {
  font-size: var(--fs-13);
  color: var(--c-text-2);
}

.track-form {
  display: flex;
  flex-direction: column;
  gap: var(--s-2);
}

.track-label {
  font-size: var(--fs-14);
  font-weight: 700;
  color: var(--c-text);
}

.input-with-button {
  display: flex;
  flex-direction: column;
  gap: var(--s-2);
}

@media (min-width: 480px) {
  .input-with-button {
    flex-direction: row;
  }
  .input-with-button input {
    flex: 1 1 auto;
  }
}

.order-detail-card {
  display: flex;
  flex-direction: column;
  gap: var(--s-5);
}

.order-card-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--s-3);
  padding-bottom: var(--s-4);
  border-bottom: 1px solid var(--c-border);
}

.order-code-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--s-2);
}

.order-code-badge {
  font-size: var(--fs-20);
  color: var(--c-text);
}

.order-date-text {
  display: block;
  margin-top: 4px;
  font-size: var(--fs-13);
  color: var(--c-text-2);
}

.feedback-alert {
  display: flex;
  align-items: center;
  gap: var(--s-2);
}

.cancelled-order-banner {
  padding: var(--s-4);
  border-radius: var(--r-md);
  background: var(--c-danger-soft);
  color: var(--c-danger);
}

.cancelled-order-banner strong {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: var(--fs-16);
}

.cancelled-order-banner p {
  margin: var(--s-1) 0 0;
  font-size: var(--fs-14);
}

/* Stepper: vertikal di HP, horizontal di tablet/desktop */
.tracking-stepper {
  list-style: none;
  margin: 0;
  padding: var(--s-4);
  border-radius: var(--r-lg);
  background: var(--c-surface-2);
  display: flex;
  flex-direction: column;
  gap: var(--s-3);
}

.stepper-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--s-3);
  color: var(--c-text-2);
  font-size: var(--fs-14);
  font-weight: 500;
}

.stepper-item:not(:last-child)::after {
  content: '';
  position: absolute;
  left: 15px;
  top: 32px;
  bottom: -14px;
  width: 2px;
  background: var(--c-border);
}

.stepper-item.completed:not(:last-child)::after {
  background: var(--c-primary);
}

.step-dot {
  position: relative;
  z-index: 1;
  width: 32px;
  height: 32px;
  border-radius: var(--r-pill);
  border: 2px solid var(--c-border);
  background: var(--c-surface);
  color: var(--c-text-2);
  display: grid;
  place-items: center;
  font-size: var(--fs-13);
  font-weight: 700;
  flex: 0 0 auto;
}

.stepper-item.completed .step-dot {
  border-color: var(--c-primary);
  background: var(--c-primary);
  color: var(--c-on-primary);
}

.stepper-item.current .step-label,
.stepper-item.completed .step-label {
  color: var(--c-text);
  font-weight: 700;
}

@media (min-width: 768px) {
  .tracking-stepper {
    flex-direction: row;
    justify-content: space-between;
    gap: var(--s-2);
  }
  .stepper-item {
    flex: 1 1 0;
    flex-direction: column;
    text-align: center;
    gap: var(--s-2);
  }
  .stepper-item:not(:last-child)::after {
    left: calc(50% + 20px);
    right: calc(-50% + 20px);
    top: 15px;
    bottom: auto;
    width: auto;
    height: 2px;
  }
}

.complete-order-box {
  display: flex;
  flex-direction: column;
  gap: var(--s-3);
  padding: var(--s-4);
  border-radius: var(--r-md);
  background: var(--c-success-soft);
  color: var(--c-success);
}

@media (min-width: 768px) {
  .complete-order-box {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
}

.complete-order-box p {
  margin: 0;
  font-size: var(--fs-14);
}

.section-box {
  display: flex;
  flex-direction: column;
  gap: var(--s-3);
  padding-top: var(--s-4);
  border-top: 1px solid var(--c-border);
}

.section-box h3 {
  margin: 0;
  font-family: var(--font-display);
  font-size: var(--fs-18);
  color: var(--c-text);
}

.info-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--s-4);
}

@media (min-width: 768px) {
  .info-grid {
    grid-template-columns: 1fr 1fr;
  }
  .info-cell-wide {
    grid-column: 1 / -1;
  }
}

.info-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.info-label {
  font-size: var(--fs-13);
  color: var(--c-text-2);
}

.info-cell strong {
  font-size: var(--fs-16);
  color: var(--c-text);
}

.info-sub {
  font-size: var(--fs-13);
  color: var(--c-text-2);
}

.cod-zone-pill {
  width: fit-content;
  margin-top: 2px;
}

.resi-highlight-box {
  margin-top: var(--s-2);
  padding: var(--s-3) var(--s-4);
  border-radius: var(--r-md);
  border: 1px solid var(--c-border);
  background: var(--c-surface-2);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--s-3);
}

.resi-copy-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.resi-caption {
  font-size: var(--fs-12);
  color: var(--c-text-2);
}

.resi-code {
  font-family: var(--font-body);
  font-size: var(--fs-18);
  font-weight: 800;
  color: var(--c-primary);
}

.payment-box-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--s-2);
}

.method-sub {
  margin: 4px 0 0;
  font-size: var(--fs-14);
  color: var(--c-text-2);
}

.helper-alert {
  display: flex;
  flex-direction: column;
  gap: var(--s-2);
  padding: var(--s-3) var(--s-4);
  border-radius: var(--r-md);
  font-size: var(--fs-14);
  line-height: var(--lh-normal);
}

.helper-alert p {
  margin: 0;
}

.helper-alert-info {
  background: var(--c-info-soft);
  color: var(--c-info);
  flex-direction: row;
  align-items: flex-start;
}

.helper-alert-warning {
  background: var(--c-warning-soft);
  color: var(--c-warning);
}

.helper-alert-success {
  background: var(--c-success-soft);
  color: var(--c-success);
  flex-direction: row;
  align-items: center;
}

.helper-alert-danger {
  background: var(--c-danger-soft);
  color: var(--c-danger);
}

.online-action-row {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s-2);
  margin-top: var(--s-1);
}

.owner-hint {
  font-size: var(--fs-13);
  color: var(--c-text-2);
}

.sync-feedback {
  font-size: var(--fs-13);
  font-weight: 700;
  color: var(--c-success);
}

.items-table {
  display: flex;
  flex-direction: column;
  gap: var(--s-3);
}

.item-row {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-start;
  gap: var(--s-3);
  padding-bottom: var(--s-3);
  border-bottom: 1px solid var(--c-border);
}

.item-details {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.item-details strong {
  font-size: var(--fs-16);
  color: var(--c-text);
}

.item-meta {
  font-size: var(--fs-13);
  color: var(--c-text-2);
}

.item-po-badge {
  width: fit-content;
}

.item-price-calc {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
}

.unit-price {
  font-size: var(--fs-13);
  color: var(--c-text-2);
}

.subtotal-price {
  font-size: var(--fs-16);
  color: var(--c-text);
}

.total-breakdown {
  display: flex;
  flex-direction: column;
  gap: var(--s-2);
}

.breakdown-row {
  display: flex;
  justify-content: space-between;
  gap: var(--s-3);
  font-size: var(--fs-14);
  color: var(--c-text-2);
}

.free-text {
  font-weight: 700;
  color: var(--c-success);
}

.total-grand {
  padding-top: var(--s-2);
  border-top: 1px solid var(--c-border);
  font-size: var(--fs-16);
  color: var(--c-text);
}

.total-amount {
  font-size: var(--fs-20);
  color: var(--c-primary);
}

.track-logs-list {
  display: flex;
  flex-direction: column;
  gap: var(--s-3);
}

.track-log-item {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  padding: var(--s-3);
  border-radius: var(--r-md);
  background: var(--c-surface-2);
}

@media (min-width: 768px) {
  .track-log-item {
    flex-direction: row;
    align-items: center;
    gap: var(--s-3);
  }
}

.track-log-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.track-log-copy strong {
  font-size: var(--fs-14);
  color: var(--c-text);
}

.track-log-copy span {
  font-size: var(--fs-13);
  color: var(--c-text-2);
}

.back-link-wrap {
  padding-top: var(--s-2);
}
</style>
