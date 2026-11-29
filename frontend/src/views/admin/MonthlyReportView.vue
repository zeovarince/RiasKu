<script setup>
import { computed, onMounted, ref } from 'vue'
import AdminBadge from './AdminBadge.vue'
import AdminPageHeader from './AdminPageHeader.vue'
import AdminIcon from '@/components/admin/AdminIcon.vue'
import AppSkeleton from '@/components/AppSkeleton.vue'
import AppEmptyState from '@/components/AppEmptyState.vue'
import { adminService } from '@/services/adminService'

const now = new Date()
const jakartaDate = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: 'numeric',
}).formatToParts(now)
const currentMonth = Number(jakartaDate.find((part) => part.type === 'month')?.value)
const currentYear = Number(jakartaDate.find((part) => part.type === 'year')?.value)
const month = ref(currentMonth)
const year = ref(currentYear)
const search = ref('')
const report = ref(null)
const transactions = ref([])
const meta = ref({ current_page: 1, last_page: 1, total: 0, per_page: 15 })
const loading = ref(false)
const exporting = ref(false)
const error = ref('')

const monthOptions = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
]
const yearOptions = computed(() => {
  return Array.from({ length: 7 }, (_, index) => currentYear - 5 + index)
})
const summary = computed(() => report.value?.summary || {})
const dailyTrend = computed(() => report.value?.daily_trend || [])
const chartPoints = computed(() => {
  if (!dailyTrend.value.length) return ''
  const max = Math.max(1, ...dailyTrend.value.map((day) => Number(day.revenue) || 0))
  const lastIndex = Math.max(1, dailyTrend.value.length - 1)

  return dailyTrend.value.map((day, index) => {
    const x = (index / lastIndex) * 1000
    const y = 190 - ((Number(day.revenue) || 0) / max) * 160
    return String(x) + ',' + String(y)
  }).join(' ')
})
const monthTitle = computed(() => monthOptions[Number(month.value) - 1] + ' ' + year.value)
const startRow = computed(() => meta.value.total === 0 ? 0 : (meta.value.current_page - 1) * meta.value.per_page + 1)
const endRow = computed(() => Math.min(meta.value.current_page * meta.value.per_page, meta.value.total))

function formatCurrency(value) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(value) || 0)
}

function formatDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(date)
}

function transactionTone(row) {
  return row.type === 'Pendapatan' ? 'green' : 'gold'
}

async function loadReport(page = 1) {
  loading.value = true
  error.value = ''

  const params = {
    month: Number(month.value),
    year: Number(year.value),
  }

  try {
    const [summaryResponse, transactionsResponse] = await Promise.all([
      adminService.monthlyReport(params),
      adminService.monthlyTransactions({
        ...params,
        search: search.value.trim() || undefined,
        page,
        per_page: 15,
      }),
    ])

    report.value = summaryResponse.data?.data || null
    transactions.value = transactionsResponse.data?.data || []
    meta.value = transactionsResponse.data?.meta || { current_page: 1, last_page: 1, total: 0, per_page: 15 }
  } catch (requestError) {
    error.value = requestError.response?.data?.message || requestError.message || 'Rekap keuangan gagal dimuat.'
    report.value = null
    transactions.value = []
    meta.value = { current_page: 1, last_page: 1, total: 0, per_page: 15 }
  } finally {
    loading.value = false
  }
}

async function exportReport() {
  exporting.value = true
  error.value = ''

  try {
    const response = await adminService.exportMonthlyReport({
      month: Number(month.value),
      year: Number(year.value),
      search: search.value.trim() || undefined,
    })
    const url = URL.createObjectURL(response.data)
    const link = document.createElement('a')
    link.href = url
    link.download = 'riasku-rekap-keuangan-' + year.value + '-' + String(month.value).padStart(2, '0') + '.csv'
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  } catch (requestError) {
    error.value = requestError.response?.data?.message || requestError.message || 'Laporan gagal diunduh.'
  } finally {
    exporting.value = false
  }
}

function changePage(page) {
  if (page < 1 || page > meta.value.last_page || loading.value) return
  loadReport(page)
}

onMounted(() => loadReport())
</script>

<template>
  <section class="admin-page monthly-report-page">
    <AdminPageHeader
      eyebrow="ADMIN / LAPORAN / REKAP BULANAN"
      title="Rekap Keuangan"
      description="Pantau pendapatan, biaya stok masuk, dan estimasi laba bulanan."
    >
      <template #actions>
        <label class="admin-field monthly-period">
          <span>Bulan</span>
          <select v-model="month" class="admin-select" @change="loadReport()">
            <option v-for="(label, index) in monthOptions" :key="label" :value="index + 1">{{ label }}</option>
          </select>
        </label>
        <label class="admin-field monthly-period">
          <span>Tahun</span>
          <select v-model="year" class="admin-select" @change="loadReport()">
            <option v-for="option in yearOptions" :key="option" :value="option">{{ option }}</option>
          </select>
        </label>
        <button class="admin-btn admin-btn-primary" type="button" :disabled="exporting" @click="exportReport">
          <AdminIcon name="download" :size="15" />
          {{ exporting ? 'Menyiapkan CSV…' : 'Unduh CSV' }}
        </button>
      </template>
    </AdminPageHeader>

    <p v-if="error" class="monthly-report-error" role="alert">{{ error }}</p>
    <p v-if="loading && !report" class="admin-panel monthly-report-state">Memuat rekap {{ monthTitle }}…</p>

    <template v-if="report">
      <div class="admin-metric-grid monthly-metrics">
        <article class="admin-metric-card">
          <span>Total pendapatan</span>
          <strong>{{ formatCurrency(summary.gross_revenue) }}</strong>
          <small>Produk pada pesanan lunas atau selesai</small>
        </article>
        <article class="admin-metric-card">
          <span>Pesanan sukses</span>
          <strong>{{ summary.successful_orders || 0 }}</strong>
          <small>Rata-rata {{ formatCurrency(summary.average_order_value) }} per pesanan</small>
        </article>
        <article class="admin-metric-card">
          <span>Produk terjual</span>
          <strong>{{ summary.products_sold || 0 }} pcs</strong>
          <small>Total kuantitas pada pesanan sukses</small>
        </article>
        <article class="admin-metric-card">
          <span>Biaya barang masuk</span>
          <strong>{{ formatCurrency(summary.stock_expense) }}</strong>
          <small>Restock dengan harga modal tercatat</small>
        </article>
        <article class="admin-metric-card">
          <span>Estimasi laba kotor</span>
          <strong :class="{ 'monthly-negative': Number(summary.gross_profit) < 0 }">{{ formatCurrency(summary.gross_profit) }}</strong>
          <small>Omzet dikurangi estimasi modal terjual</small>
        </article>
      </div>

      <article class="admin-panel monthly-chart-panel">
        <div class="admin-panel-heading">
          <div>
            <h2>Tren pendapatan harian</h2>
            <p>{{ monthTitle }} · zona waktu Asia/Jakarta</p>
          </div>
          <AdminBadge tone="neutral">{{ formatCurrency(summary.gross_revenue) }}</AdminBadge>
        </div>
        <div class="monthly-chart-wrap" :class="{ 'is-loading': loading }">
          <svg viewBox="0 0 1000 220" preserveAspectRatio="none" role="img" :aria-label="'Tren pendapatan harian bulan ' + monthTitle">
            <line v-for="y in [30, 70, 110, 150, 190]" :key="y" x1="0" :y1="y" x2="1000" :y2="y" class="monthly-chart-grid" />
            <polyline v-if="chartPoints" :points="chartPoints" class="monthly-chart-line" />
            <text x="0" y="214" class="monthly-chart-label">1</text>
            <text x="500" y="214" class="monthly-chart-label">{{ Math.ceil(dailyTrend.length / 2) }}</text>
            <text x="985" y="214" text-anchor="end" class="monthly-chart-label">{{ dailyTrend.length }}</text>
          </svg>
          <p v-if="!loading && !Number(summary.gross_revenue)" class="monthly-chart-empty">Belum ada pendapatan pada bulan ini.</p>
        </div>
      </article>

      <article class="admin-panel monthly-transactions-panel">
        <div class="admin-toolbar">
          <div class="admin-panel-title">
            <div>
              <h2>Rincian transaksi</h2>
              <p class="monthly-panel-subtitle">Pendapatan pesanan dan pengeluaran barang masuk pada {{ monthTitle }}.</p>
            </div>
            <AdminBadge>{{ meta.total }} transaksi</AdminBadge>
          </div>
          <div class="admin-toolbar-actions">
            <label class="admin-search monthly-search">
              <AdminIcon name="search" :size="15" />
              <input
                v-model="search"
                type="search"
                placeholder="Cari pesanan, produk, supplier…"
                @keyup.enter="loadReport()"
              />
            </label>
            <button class="admin-btn admin-btn-outline admin-btn-small" type="button" @click="loadReport()">
              Cari
            </button>
          </div>
        </div>

        <AppSkeleton v-if="loading" variant="list" :count="4" />

        <AppEmptyState
          v-else-if="transactions.length === 0"
          icon="file-text"
          title="Belum ada transaksi"
          description="Tidak ada transaksi untuk periode dan pencarian ini."
        />

        <div v-else>
          <!-- Mobile Card List (< 768px) -->
          <div class="admin-mobile-cards">
            <article v-for="row in transactions" :key="`m-${row.type}-${row.transaction_id}`" class="admin-mcard">
              <div class="admin-mcard-head">
                <div>
                  <strong class="admin-code">{{ row.transaction_id }}</strong>
                  <span class="admin-text-muted">{{ formatDate(row.date) }}</span>
                </div>
                <AdminBadge :tone="transactionTone(row)">{{ row.type }}</AdminBadge>
              </div>
              <p class="monthly-mcard-desc">{{ row.description }}</p>
              <div class="admin-mcard-meta">
                <div>
                  <span class="admin-mcard-label">Nominal</span>
                  <strong :class="row.type === 'Pendapatan' ? 'monthly-income' : 'monthly-expense'">
                    {{ row.amount === null ? '—' : formatCurrency(row.amount) }}
                  </strong>
                </div>
                <div>
                  <span class="admin-mcard-label">Jumlah &amp; Status</span>
                  <span>{{ row.quantity }} pcs · {{ row.status }}</span>
                </div>
              </div>
            </article>
          </div>

          <!-- Desktop Table (>= 768px) -->
          <div class="admin-table-wrap admin-table-desktop">
            <table class="admin-table monthly-transactions-table">
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>ID transaksi</th>
                  <th>Keterangan</th>
                  <th>Jenis</th>
                  <th>Jumlah</th>
                  <th>Nominal</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in transactions" :key="row.type + row.transaction_id">
                  <td>{{ formatDate(row.date) }}</td>
                  <td><strong class="admin-code">{{ row.transaction_id }}</strong></td>
                  <td class="monthly-description">{{ row.description }}</td>
                  <td><AdminBadge :tone="transactionTone(row)">{{ row.type }}</AdminBadge></td>
                  <td>{{ row.quantity }} pcs</td>
                  <td :class="row.type === 'Pendapatan' ? 'monthly-income' : 'monthly-expense'">
                    {{ row.amount === null ? '—' : formatCurrency(row.amount) }}
                  </td>
                  <td>{{ row.status }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        <div class="monthly-pagination">
          <span>Menampilkan {{ startRow }}–{{ endRow }} dari {{ meta.total }}</span>
          <div>
            <button class="admin-btn admin-btn-outline admin-btn-small" type="button" :disabled="meta.current_page <= 1 || loading" @click="changePage(meta.current_page - 1)">Sebelumnya</button>
            <span>Halaman {{ meta.current_page }} dari {{ meta.last_page }}</span>
            <button class="admin-btn admin-btn-outline admin-btn-small" type="button" :disabled="meta.current_page >= meta.last_page || loading" @click="changePage(meta.current_page + 1)">Berikutnya</button>
          </div>
        </div>
      </article>

      <article class="admin-panel monthly-report-note">
        <div>
          <strong>Catatan perhitungan</strong>
          <p>Laba kotor memakai rata-rata harga modal barang masuk sampai akhir periode. Produk tanpa riwayat modal memakai harga modal produk saat ini. Biaya barang masuk hanya mencakup baris restock yang memiliki harga modal.</p>
        </div>
        <AdminBadge tone="gold">Estimasi modal</AdminBadge>
      </article>
    </template>
  </section>
</template>

<style scoped>
.monthly-report-page {
  display: flex;
  flex-direction: column;
  gap: var(--s-4);
}

.monthly-period {
  flex: 1 1 130px;
  min-width: 0;
  margin: 0;
  gap: 4px;
}

.monthly-period span {
  color: var(--c-text-2);
  font-size: var(--fs-12);
}

.monthly-period select {
  min-height: var(--tap);
}

.monthly-metrics {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.monthly-metrics .admin-metric-card {
  min-width: 0;
}

.monthly-metrics .admin-metric-card > strong {
  font-size: clamp(1rem, 1.4vw, 1.35rem);
}

.monthly-chart-panel {
  padding: var(--s-4);
}

.monthly-chart-wrap {
  position: relative;
  height: 185px;
  margin-top: var(--s-4);
}

.monthly-chart-wrap.is-loading {
  opacity: 0.55;
}

.monthly-chart-wrap svg {
  width: 100%;
  height: 100%;
  overflow: visible;
}

.monthly-chart-grid {
  stroke: var(--c-border);
  stroke-width: 1;
}

.monthly-chart-line {
  fill: none;
  stroke: var(--c-primary);
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-width: 4;
  vector-effect: non-scaling-stroke;
}

.monthly-chart-label {
  fill: var(--c-text-2);
  font-size: var(--fs-12);
}

.monthly-chart-empty {
  position: absolute;
  inset: 35% 0 auto;
  margin: 0;
  color: var(--c-text-2);
  font-size: var(--fs-13);
  text-align: center;
}

.monthly-transactions-panel {
  min-width: 0;
}

.monthly-panel-subtitle {
  margin: 4px 0 0;
  color: var(--c-text-2);
  font-size: var(--fs-13);
}

.monthly-search {
  width: 100%;
}

.monthly-description {
  min-width: 170px;
  white-space: normal !important;
}

.monthly-mcard-desc {
  margin: 0;
  font-size: var(--fs-14);
  color: var(--c-text);
  line-height: 1.45;
}

.monthly-income {
  color: var(--c-success) !important;
  font-weight: 700;
}

.monthly-expense {
  color: var(--c-warning) !important;
  font-weight: 700;
}

.monthly-negative {
  color: var(--c-danger) !important;
}

.monthly-pagination {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--s-3);
  padding-top: var(--s-4);
  color: var(--c-text-2);
  font-size: var(--fs-13);
}

.monthly-pagination > div {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--s-2);
}

.monthly-pagination button:disabled,
.monthly-report-page button:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.monthly-report-error {
  margin: 0;
  padding: var(--s-3) var(--s-4);
  border: 1px solid color-mix(in srgb, var(--c-danger) 28%, transparent);
  border-radius: var(--r-md);
  color: var(--c-danger);
  background: var(--c-danger-soft);
  font-size: var(--fs-14);
}

.monthly-report-state {
  color: var(--c-text-2);
  font-size: var(--fs-14);
}

.monthly-report-note {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--s-3);
  background: var(--c-warning-soft);
  border-color: color-mix(in srgb, var(--c-warning) 28%, transparent);
}

.monthly-report-note strong {
  color: var(--c-text);
  font-size: var(--fs-14);
}

.monthly-report-note p {
  margin: 4px 0 0;
  color: var(--c-text-2);
  font-size: var(--fs-13);
  line-height: 1.55;
}

@media (min-width: 768px) {
  .monthly-period {
    flex: 0 0 auto;
    min-width: 130px;
  }

  .monthly-metrics {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .monthly-chart-panel {
    padding: var(--s-5);
  }

  .monthly-chart-wrap {
    height: 220px;
  }

  .monthly-search {
    width: min(280px, 45vw);
  }

  .monthly-pagination {
    flex-direction: row;
    align-items: center;
  }

  .monthly-report-note {
    flex-direction: row;
    align-items: center;
  }
}

@media (min-width: 1024px) {
  .monthly-metrics {
    grid-template-columns: repeat(5, minmax(0, 1fr));
  }
}
</style>
