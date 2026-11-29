<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AdminPageHeader from './AdminPageHeader.vue'
import AdminBadge from './AdminBadge.vue'
import AdminIcon from '@/components/admin/AdminIcon.vue'
import AppIcon from '@/components/AppIcon.vue'
import AppSkeleton from '@/components/AppSkeleton.vue'
import AppEmptyState from '@/components/AppEmptyState.vue'
import { adminService } from '@/services/adminService'
import { formatRupiah } from '@/utils/currency'

const filterTabs = [
  { label: 'Semua', value: 'all', summaryKey: 'all' },
  { label: 'Menunggu Bayar', value: 'menunggu_pembayaran', summaryKey: 'menunggu_pembayaran' },
  { label: 'Diproses', value: 'diproses', summaryKey: 'diproses' },
  { label: 'Dikirim', value: 'dikirim', summaryKey: 'dikirim' },
  { label: 'Selesai', value: 'selesai', summaryKey: 'selesai' },
  { label: 'Dibatalkan', value: 'dibatalkan', summaryKey: 'dibatalkan' },
]

const activeStatus = ref('all')
const search = ref('')
const selectedPaymentMethod = ref('all')
const selectedOrderType = ref('all')

const orders = ref([])
const loading = ref(false)
const errorMessage = ref('')
const meta = ref({ current_page: 1, last_page: 1, per_page: 15, total: 0 })
const summary = ref({
  all: 0,
  menunggu_pembayaran: 0,
  diproses: 0,
  dikirim: 0,
  selesai: 0,
  dibatalkan: 0,
  action_required_count: 0,
})

function resolveStatusValue(order) {
  const raw = String(order.order_status || order.status || 'menunggu_pembayaran').toLowerCase()
  if (raw === 'pending') {
    return order.payment_method === 'cod' ? 'diproses' : 'menunggu_pembayaran'
  }
  return raw
}

function mapTone(orderStatus) {
  switch (orderStatus) {
    case 'selesai': return 'green'
    case 'diproses': return 'lavender'
    case 'dikirim': return 'blue'
    case 'menunggu_pembayaran': return 'gold'
    case 'dibatalkan': return 'red'
    default: return 'neutral'
  }
}

function mapStatusLabel(orderStatus) {
  switch (orderStatus) {
    case 'menunggu_pembayaran': return 'Menunggu Bayar'
    case 'diproses': return 'Diproses'
    case 'dikirim': return 'Dikirim'
    case 'selesai': return 'Selesai'
    case 'dibatalkan': return 'Dibatalkan'
    default: return orderStatus || 'Menunggu'
  }
}

function formatPaymentLabel(order) {
  const isCod = order.payment_method === 'cod' || order.payment_channel === 'cash'
  if (isCod) {
    return 'COD (Uang Tunai)'
  }
  return `Online (${String(order.payment_channel || 'Midtrans').toUpperCase()})`
}

function formatDate(isoString) {
  if (!isoString) return '-'
  try {
    return new Date(isoString).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  } catch {
    return isoString
  }
}

let ordersRequestSeq = 0

async function fetchOrders(page = 1) {
  const seq = ++ordersRequestSeq
  loading.value = true
  errorMessage.value = ''
  try {
    const params = {
      page,
      per_page: 15,
    }
    if (search.value.trim()) params.search = search.value.trim()
    if (activeStatus.value !== 'all') params.status = activeStatus.value
    if (selectedPaymentMethod.value !== 'all') params.payment_method = selectedPaymentMethod.value
    if (selectedOrderType.value !== 'all') params.is_preorder = selectedOrderType.value

    const res = await adminService.orders(params)
    if (seq !== ordersRequestSeq) return
    const rows = Array.isArray(res.data?.data) ? res.data.data : []

    orders.value = rows.map((o) => {
      const effectiveStatus = resolveStatusValue(o)
      const itemCount = o.total_items_count ?? o.items?.length ?? 0
      const amount = o.total_amount ?? o.total ?? 0

      return {
        id: o.id,
        code: o.order_code,
        customer: o.customer_name || o.recipient_name || 'Pelanggan',
        phone: o.customer_phone || o.recipient_phone || '',
        itemLabel: `${itemCount} item`,
        total: formatRupiah(amount),
        payment: formatPaymentLabel(o),
        paymentPaid: o.payment_status === 'dibayar' || o.payment_status === 'lunas' || o.payment_status === 'settlement',
        status: mapStatusLabel(effectiveStatus),
        tone: mapTone(effectiveStatus),
        trackingNumber: o.tracking_number || null,
        hasPreorder: Boolean(o.has_preorder_items),
        preorderDays: o.preorder_estimate_days || null,
        date: formatDate(o.created_at),
      }
    })

    if (res.data?.meta) {
      meta.value = res.data.meta
    }
    if (res.data?.summary) {
      summary.value = res.data.summary
    }
  } catch (err) {
    if (seq !== ordersRequestSeq) return
    orders.value = []
    errorMessage.value = err.response?.data?.message || 'Gagal memuat daftar pesanan dari server.'
  } finally {
    if (seq === ordersRequestSeq) {
      loading.value = false
    }
  }
}

let searchTimer = null
watch(search, () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    fetchOrders(1)
  }, 350)
})

watch([activeStatus, selectedPaymentMethod, selectedOrderType], () => {
  fetchOrders(1)
})

onMounted(() => {
  fetchOrders(1)
})

onBeforeUnmount(() => {
  clearTimeout(searchTimer)
})
</script>

<template>
  <section class="admin-page">
    <AdminPageHeader
      eyebrow="ADMIN / TRANSAKSI / PESANAN"
      title="Pesanan"
      description="Pantau transaksi pembelian, nomor resi, dan kelola status pesanan pelanggan (COD &amp; Online Payment)."
    />

    <div v-if="errorMessage" class="admin-inline-error" role="alert">
      <AppIcon name="alert-triangle" :size="18" />
      <span>{{ errorMessage }}</span>
    </div>

    <article class="admin-panel">
      <div class="admin-filter-tabs">
        <button
          v-for="tab in filterTabs"
          :key="tab.value"
          type="button"
          :class="{ active: activeStatus === tab.value }"
          @click="activeStatus = tab.value"
        >
          {{ tab.label }}
          <span>{{ summary[tab.summaryKey] ?? 0 }}</span>
        </button>
      </div>

      <div class="admin-toolbar">
        <label class="admin-search wide">
          <AdminIcon name="search" :size="16" />
          <input v-model="search" placeholder="Cari kode pesanan, nama, no. HP, atau no. resi..." />
        </label>
        <div class="admin-toolbar-actions">
          <select v-model="selectedPaymentMethod" class="admin-select" aria-label="Filter metode bayar">
            <option value="all">Semua metode bayar</option>
            <option value="cod">COD (Uang Tunai Surabaya)</option>
            <option value="online">Online (Midtrans / QRIS / VA)</option>
          </select>
          <select v-model="selectedOrderType" class="admin-select" aria-label="Filter jenis stok pesanan">
            <option value="all">Semua jenis pesanan</option>
            <option value="1">Pesanan Pre-Order</option>
            <option value="0">Ready Stock</option>
          </select>
        </div>
      </div>

      <AppSkeleton v-if="loading" variant="list" :count="5" />

      <AppEmptyState
        v-else-if="!orders.length"
        icon="orders"
        title="Belum ada pesanan"
        description="Belum ada transaksi yang sesuai dengan filter atau pencarian saat ini."
      />

      <div v-else>
        <!-- Tampilan Kartu Mobile (< 768px) -->
        <div class="admin-mobile-cards">
          <article v-for="order in orders" :key="`m-${order.code}`" class="admin-mcard">
            <div class="admin-mcard-head">
              <div>
                <strong class="admin-code">{{ order.code }}</strong>
                <span v-if="order.hasPreorder" class="order-po-tag">
                  PO{{ order.preorderDays ? ` · ${order.preorderDays}h` : '' }}
                </span>
                <p class="order-mcard-customer">
                  <strong>{{ order.customer }}</strong>
                  <span class="admin-text-muted">{{ order.itemLabel }}{{ order.phone ? ` · ${order.phone}` : '' }}</span>
                </p>
              </div>
              <AdminBadge :tone="order.tone">{{ order.status }}</AdminBadge>
            </div>

            <div class="admin-mcard-meta">
              <div>
                <span class="admin-mcard-label">Total</span>
                <strong>{{ order.total }}</strong>
              </div>
              <div>
                <span class="admin-mcard-label">Pembayaran</span>
                <span>{{ order.payment }}</span>
                <span class="order-paid-tag" :class="{ paid: order.paymentPaid }">
                  <AppIcon v-if="order.paymentPaid" name="check" :size="12" />
                  {{ order.paymentPaid ? 'Lunas' : 'Belum Lunas' }}
                </span>
              </div>
              <div>
                <span class="admin-mcard-label">Tanggal</span>
                <span>{{ order.date }}</span>
              </div>
              <div v-if="order.trackingNumber">
                <span class="admin-mcard-label">No. Resi</span>
                <span class="order-resi-line">{{ order.trackingNumber }}</span>
              </div>
            </div>

            <div class="admin-mcard-actions">
              <span class="admin-text-muted">Ketuk untuk kelola status</span>
              <RouterLink :to="`/admin/orders/${order.code}`" class="admin-btn admin-btn-outline admin-btn-small">
                Detail Pesanan
                <AppIcon name="arrow-right" :size="14" />
              </RouterLink>
            </div>
          </article>
        </div>

        <!-- Tampilan Tabel Desktop (>= 768px) -->
        <div class="admin-table-wrap admin-table-desktop">
          <table class="admin-table admin-orders-table">
            <thead>
              <tr>
                <th>Kode Pesanan</th>
                <th>Pelanggan &amp; Item</th>
                <th>Total Belanja</th>
                <th>Metode Bayar</th>
                <th>Status &amp; Resi</th>
                <th>Tanggal</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="order in orders" :key="order.code">
                <td>
                  <strong class="admin-code">{{ order.code }}</strong>
                  <span v-if="order.hasPreorder" class="order-po-tag">
                    PO{{ order.preorderDays ? ` · ${order.preorderDays}h` : '' }}
                  </span>
                </td>
                <td>
                  <strong>{{ order.customer }}</strong>
                  <small>{{ order.itemLabel }}{{ order.phone ? ` · ${order.phone}` : '' }}</small>
                </td>
                <td>
                  <strong>{{ order.total }}</strong>
                </td>
                <td>
                  <span>{{ order.payment }}</span>
                  <small class="order-paid-tag" :class="{ paid: order.paymentPaid }">
                    <AppIcon v-if="order.paymentPaid" name="check" :size="12" />
                    {{ order.paymentPaid ? 'Lunas' : 'Belum Lunas' }}
                  </small>
                </td>
                <td>
                  <AdminBadge :tone="order.tone">{{ order.status }}</AdminBadge>
                  <small v-if="order.trackingNumber" class="order-resi-line">
                    Resi: {{ order.trackingNumber }}
                  </small>
                </td>
                <td>{{ order.date }}</td>
                <td>
                  <RouterLink :to="`/admin/orders/${order.code}`" class="admin-mini-link">
                    Detail
                  </RouterLink>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="admin-table-foot">
        <span>Menampilkan {{ orders.length }} dari {{ meta.total }} pesanan</span>
        <div class="admin-pagination">
          <button
            type="button"
            aria-label="Halaman sebelumnya"
            :disabled="meta.current_page <= 1 || loading"
            @click="fetchOrders(meta.current_page - 1)"
          >
            <AppIcon name="chevron-left" :size="16" />
          </button>
          <span class="pagination-page">
            {{ meta.current_page }} / {{ meta.last_page || 1 }}
          </span>
          <button
            type="button"
            aria-label="Halaman berikutnya"
            :disabled="meta.current_page >= meta.last_page || loading"
            @click="fetchOrders(meta.current_page + 1)"
          >
            <AppIcon name="chevron-right" :size="16" />
          </button>
        </div>
      </div>
    </article>
  </section>
</template>

<style scoped>
.order-po-tag {
  display: inline-block;
  margin-left: 6px;
  padding: 2px 8px;
  border-radius: var(--r-pill);
  background: var(--c-warning-soft);
  color: var(--c-warning);
  font-size: var(--fs-12);
  font-weight: 700;
}

.order-mcard-customer {
  margin: 6px 0 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: var(--fs-14);
}

.order-paid-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: var(--fs-12);
  color: var(--c-text-2);
}

.order-paid-tag.paid {
  color: var(--c-success);
  font-weight: 600;
}

.order-resi-line {
  display: block;
  margin-top: 4px;
  font-size: var(--fs-12);
  color: var(--c-text-2);
  font-variant-numeric: tabular-nums;
}
</style>
