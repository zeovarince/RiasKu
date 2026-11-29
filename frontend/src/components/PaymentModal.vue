<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import { simulatePaymentSuccess, syncPaymentStatus } from '@/services/paymentService'
import { formatRupiah } from '@/utils/currency'

const props = defineProps({
  order: { type: Object, required: true },
  payment: { type: Object, required: true },
})

const emit = defineEmits(['close', 'payment-success'])
const router = useRouter()

const dialogRef = ref(null)
const isSimulating = ref(false)
const isCheckingStatus = ref(false)
const copyStatus = ref('')
const copyFailed = ref(false)
const localQrDataUrl = ref('')
const remoteQrFailed = ref(false)
const isPaid = ref(
  props.payment?.transaction_status === 'settlement' ||
  props.order?.payment_status === 'dibayar' ||
  props.order?.payment_status === 'lunas',
)
const simulationMessage = ref('')
const syncMessage = ref('')
let pollTimer = null
let pollDelayMs = 8000
let isPollingActive = false
let copyTimer = null
let lastCopyAnnouncement = ''
let isPollInFlight = false
let pressedOutsideDialog = false

const isCod = computed(() => props.order?.payment_method === 'cod' || props.payment?.payment_type === 'cod_cash')
const isVa = computed(() => props.payment?.payment_type === 'bank_transfer' || props.payment?.payment_type === 'echannel')
const ewalletChannel = computed(() => {
  const type = String(props.payment?.payment_type || '').toLowerCase()
  const payloadChannel = String(props.payment?.payload_response?.channel || '').toLowerCase()
  const orderChannel = String(props.order?.payment_channel || '').toLowerCase()
  for (const candidate of [type, payloadChannel, orderChannel]) {
    if (['gopay', 'shopeepay', 'dana'].includes(candidate)) return candidate
  }
  return ''
})
const isEwallet = computed(() => Boolean(ewalletChannel.value) || Boolean(props.payment?.deeplink_url))
const isQris = computed(() => props.payment?.payment_type === 'qris' && !isEwallet.value)
const ewalletDisplayLabel = computed(() => {
  if (ewalletChannel.value === 'gopay') return 'GOPAY'
  if (ewalletChannel.value === 'shopeepay') return 'SHOPEEPAY'
  if (ewalletChannel.value === 'dana') return 'DANA'
  return 'E-WALLET'
})

const paymentMode = computed(() => {
  const mode = props.payment?.midtrans_mode || props.payment?.payload_response?.mode || ''
  if (mode) return String(mode).toLowerCase()
  if (String(props.payment?.transaction_id || '').startsWith('MOCK-')) return 'local_simulation'
  return import.meta.env.DEV ? 'live_sandbox' : 'live_production'
})

const isLocalSimulation = computed(() => paymentMode.value === 'local_simulation')
const isSandboxMode = computed(() => paymentMode.value === 'live_sandbox')
const canSimulate = computed(() => Boolean(props.payment?.can_simulate) || isLocalSimulation.value)

const bankName = computed(() => {
  const bank = props.payment?.bank || ''
  return bank ? bank.toUpperCase() : 'VIRTUAL ACCOUNT'
})

const qrImageSrc = computed(() => {
  if (localQrDataUrl.value) return localQrDataUrl.value
  if (!remoteQrFailed.value && props.payment?.qr_url) return props.payment.qr_url
  return null
})

const midtransSimulatorInfo = computed(() => {
  const bank = String(props.payment?.bank || '').toLowerCase()
  const type = String(props.payment?.payment_type || '').toLowerCase()
  if (type === 'qris') {
    return {
      url: 'https://simulator.sandbox.midtrans.com/v2/qris/index',
      label: 'Buka Midtrans QRIS Simulator',
      hint: 'Salin URL QR Code di bawah, tempel di Midtrans QRIS Simulator v2, lalu pilih issuer mana saja (GoPay, ShopeePay, DANA, OVO, atau LinkAja).',
    }
  }
  if (type === 'bank_transfer' && ['bca', 'bni'].includes(bank)) {
    return {
      url: `https://simulator.sandbox.midtrans.com/${bank}/va/index`,
      label: `Buka Midtrans ${bank.toUpperCase()} VA Simulator`,
      hint: `Salin nomor Virtual Account ${bank.toUpperCase()} di atas, lalu tempel di simulator Midtrans.`,
    }
  }
  if (type === 'bank_transfer' && bank === 'bri') {
    return {
      url: 'https://simulator.sandbox.midtrans.com/openapi/va/index?bank=bri',
      label: 'Buka Midtrans BRI VA Simulator',
      hint: 'Salin nomor Virtual Account BRI di atas, lalu tempel di simulator Midtrans.',
    }
  }
  if (type === 'echannel') {
    return {
      url: 'https://simulator.sandbox.midtrans.com/openapi/va/index?bank=mandiri',
      label: 'Buka Midtrans Mandiri Bill Simulator',
      hint: 'Masukkan Kode Perusahaan & Bill Key di atas pada simulator Mandiri Bill Midtrans.',
    }
  }
  if (type === 'gopay' || type === 'shopeepay') {
    return {
      url: props.payment?.qr_url
        ? 'https://simulator.sandbox.midtrans.com/v2/qris/index'
        : 'https://simulator.sandbox.midtrans.com/v2/deeplink/index',
      label: `Buka Midtrans ${type === 'shopeepay' ? 'ShopeePay' : 'GoPay'} Simulator`,
      hint: props.payment?.qr_url
        ? 'Salin URL QR Code di bawah lalu tempel di simulator QRIS v2 Midtrans, atau klik tombol pembayaran e-wallet.'
        : 'Tempel tautan deeplink pembayaran pada simulator Deeplink Midtrans.',
    }
  }
  return {
    url: 'https://simulator.sandbox.midtrans.com/',
    label: 'Buka Midtrans Payment Simulator',
    hint: 'Gunakan simulator resmi Midtrans untuk menguji pelunasan transaksi sandbox.',
  }
})

async function renderLocalQr(qrString) {
  remoteQrFailed.value = false
  if (!qrString) {
    localQrDataUrl.value = ''
    return
  }
  try {
    const mod = await import('qrcode')
    const toDataURL = mod.toDataURL || mod.default?.toDataURL
    if (typeof toDataURL === 'function') {
      localQrDataUrl.value = await toDataURL(String(qrString), {
        width: 240,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: { dark: '#3f2630', light: '#ffffff' },
      })
    }
  } catch {
    localQrDataUrl.value = ''
  }
}

watch(
  () => props.payment?.qr_string,
  (qrString) => {
    renderLocalQr(qrString)
  },
  { immediate: true },
)

watch(
  () => props.payment?.id,
  () => {
    isPaid.value = (
      props.payment?.transaction_status === 'settlement' ||
      props.order?.payment_status === 'dibayar' ||
      props.order?.payment_status === 'lunas'
    )
    simulationMessage.value = ''
    syncMessage.value = ''
    remoteQrFailed.value = false
    pollDelayMs = 8000
  },
)

function legacyCopy(text) {
  const previousFocus = document.activeElement
  const field = Object.assign(document.createElement('textarea'), { value: text })
  field.setAttribute('readonly', '')
  field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0'
  document.body.append(field)
  field.select()
  try {
    return document.execCommand('copy')
  } finally {
    field.remove()
    previousFocus?.focus?.({ preventScroll: true })
  }
}

function announceCopy(ok, label = 'Nomor VA') {
  if (copyTimer) clearTimeout(copyTimer)
  copyFailed.value = !ok
  let message = ok ? `${label} berhasil disalin` : `Gagal menyalin ${label}`
  if (message === lastCopyAnnouncement) message += '\u00A0'
  lastCopyAnnouncement = message
  copyStatus.value = ''
  requestAnimationFrame(() => {
    copyStatus.value = message
  })
  copyTimer = setTimeout(() => {
    copyStatus.value = ''
    copyFailed.value = false
  }, 2200)
}

async function copyToClipboard(text, label = 'Nomor VA') {
  const value = String(text || '').trim()
  if (!value) return
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value)
    } else if (!legacyCopy(value)) {
      throw new Error('Copy failed')
    }
    announceCopy(true, label)
  } catch {
    if (legacyCopy(value)) {
      announceCopy(true, label)
    } else {
      announceCopy(false, label)
    }
  }
}

function closeModal() {
  stopPolling()
  if (dialogRef.value?.open) {
    dialogRef.value.close()
  }
  emit('close')
}

function handleDialogClose() {
  stopPolling()
  emit('close')
}

function isPointerOutsideDialog(event, dialog) {
  const rect = dialog.getBoundingClientRect()
  return event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom
}

function handlePointerDown(event) {
  if ('closedBy' in HTMLDialogElement.prototype || !dialogRef.value) return
  pressedOutsideDialog = isPointerOutsideDialog(event, dialogRef.value)
}

function handlePointerUp(event) {
  if ('closedBy' in HTMLDialogElement.prototype || !dialogRef.value) return
  if (pressedOutsideDialog && isPointerOutsideDialog(event, dialogRef.value)) {
    closeModal()
  }
  pressedOutsideDialog = false
}

async function handleCheckStatus(manual = false) {
  if (isPaid.value || isCod.value) return
  if (!manual && (document.hidden || isPollInFlight)) return

  isPollInFlight = true
  if (manual) isCheckingStatus.value = true

  try {
    const orderCode = props.order.order_code || props.order.id
    const result = await syncPaymentStatus(orderCode)
    pollDelayMs = 8000

    const orderPayStatus = String(result?.order?.payment_status || '').toLowerCase()
    const trxStatus = String(result?.midtrans_status || result?.payment?.transaction_status || '').toLowerCase()

    if (['dibayar', 'lunas', 'settlement', 'capture'].includes(orderPayStatus) || ['settlement', 'capture'].includes(trxStatus)) {
      isPaid.value = true
      stopPolling()
      syncMessage.value = 'Pembayaran berhasil terverifikasi lunas secara real-time.'
      emit('payment-success', result)
    } else if (['expire', 'cancel', 'deny', 'kadaluarsa', 'dibatalkan'].includes(trxStatus) || ['kadaluarsa', 'dibatalkan'].includes(orderPayStatus)) {
      stopPolling()
      syncMessage.value = `Transaksi ${trxStatus || orderPayStatus}. Stok pesanan telah dikembalikan.`
    } else if (manual) {
      syncMessage.value = result?.message || `Status terkini: ${trxStatus || orderPayStatus || 'Menunggu Pembayaran'}`
    }
  } catch (err) {
    pollDelayMs = Math.min(20000, Math.round(pollDelayMs * 1.5))
    if (manual) {
      syncMessage.value = err.response?.data?.message || 'Gagal memeriksa status ke server.'
    }
  } finally {
    isPollInFlight = false
    if (manual) isCheckingStatus.value = false
  }
}

function scheduleNextPoll() {
  if (!isPollingActive || isPaid.value || isCod.value || isLocalSimulation.value) return
  pollTimer = setTimeout(async () => {
    await handleCheckStatus(false)
    scheduleNextPoll()
  }, pollDelayMs)
}

function startPolling() {
  if (isPaid.value || isCod.value || isLocalSimulation.value) return
  stopPolling()
  pollDelayMs = 8000
  isPollingActive = true
  scheduleNextPoll()
}

function stopPolling() {
  isPollingActive = false
  if (pollTimer) {
    clearTimeout(pollTimer)
    pollTimer = null
  }
}

async function handleSimulatePay() {
  if (!props.payment?.id) return
  isSimulating.value = true
  simulationMessage.value = ''
  try {
    const result = await simulatePaymentSuccess(props.payment.id)
    isPaid.value = true
    stopPolling()
    simulationMessage.value = result.message || 'Pembayaran berhasil dikonfirmasi!'
    emit('payment-success', result)
  } catch (err) {
    simulationMessage.value = err.response?.data?.message || err.message || 'Gagal melakukan simulasi pembayaran.'
  } finally {
    isSimulating.value = false
  }
}

function goToTracking() {
  stopPolling()
  if (dialogRef.value?.open) {
    dialogRef.value.close()
  }
  emit('close')
  router.push({ name: 'order-track', query: { code: props.order.order_code } })
}

onMounted(() => {
  if (dialogRef.value && !dialogRef.value.open) {
    dialogRef.value.showModal()
  }
  startPolling()
})

onUnmounted(() => {
  stopPolling()
  if (copyTimer) clearTimeout(copyTimer)
  if (dialogRef.value?.open) {
    dialogRef.value.close()
  }
})
</script>

<template>
  <dialog
    ref="dialogRef"
    class="payment-dialog"
    closedby="any"
    aria-labelledby="payment-modal-title"
    @close="handleDialogClose"
    @pointerdown="handlePointerDown"
    @pointerup="handlePointerUp"
  >
    <div class="payment-modal">
      <header class="modal-header">
        <div>
          <span class="modal-kicker">{{ isCod ? 'Konfirmasi COD Surabaya' : 'Instruksi Pembayaran Midtrans' }}</span>
          <h1 id="payment-modal-title" class="modal-title tabular-nums">Pesanan {{ order.order_code }}</h1>
        </div>
        <button class="modal-close-btn" type="button" aria-label="Tutup modal pembayaran" @click="closeModal">
          <AppIcon name="x" :size="20" />
        </button>
      </header>

      <div class="modal-body">
        <!-- Berhasil -->
        <div v-if="isPaid" class="payment-success-card">
          <div class="success-icon" aria-hidden="true">
            <AppIcon name="check" :size="28" />
          </div>
          <h2>Pembayaran Berhasil!</h2>
          <p>Pembayaran pesanan Anda telah terverifikasi lunas dan sedang dipersiapkan tim RiasKu.</p>
          <button class="button button-primary" type="button" autofocus @click="goToTracking">
            <span>Lihat Status Pesanan</span>
            <AppIcon name="arrow-right" :size="17" />
          </button>
        </div>

        <div v-else class="payment-instructions-wrap">
          <div class="payment-amount-box">
            <span>Total Tagihan Pembayaran</span>
            <strong class="tabular-nums">{{ formatRupiah(order.total_amount ?? order.total ?? 0) }}</strong>
            <small v-if="!isCod">Batas waktu bayar: 24 jam dari pemesanan</small>
            <small v-else>Bayar tunai kepada kurir saat paket tiba di Surabaya</small>
          </div>

          <!-- COD Surabaya -->
          <div v-if="isCod" class="cod-instruction-card">
            <span class="stock-pill pill-preorder">
              <AppIcon name="map-pin" :size="14" />
              <span>COD Khusus Kota Surabaya</span>
            </span>
            <p><strong>Penerima:</strong> {{ order.customer_name || order.recipient_name }} ({{ order.customer_phone || order.recipient_phone }})</p>
            <p><strong>Alamat:</strong> {{ order.shipping_address }}, {{ order.shipping_city || order.destination_city }}</p>
            <p v-if="order.shipping_courier || order.courier">
              <strong>Pengiriman:</strong> {{ order.shipping_courier || `${order.courier} ${order.courier_service || ''}`.trim() }}
            </p>
            <ul class="cod-checklist">
              <li>
                <AppIcon name="check" :size="15" />
                <span>Siapkan uang pas <strong class="tabular-nums">{{ formatRupiah(order.total_amount ?? order.total ?? 0) }}</strong> saat kurir tiba.</span>
              </li>
              <li>
                <AppIcon name="check" :size="15" />
                <span>Periksa paket Anda bersama kurir sebelum serah terima tunai.</span>
              </li>
            </ul>
          </div>

          <!-- QRIS / E-Wallet QR -->
          <div v-else-if="isQris || (isEwallet && (qrImageSrc || payment.qr_string || payment.qr_url))" class="qris-card">
            <div class="qris-header">
              <span class="qris-logo">{{ isQris ? 'QRIS' : ewalletDisplayLabel }}</span>
              <span class="stock-pill pill-info">Midtrans Core API</span>
            </div>
            <div class="qris-visual">
              <img
                v-if="qrImageSrc"
                :src="qrImageSrc"
                :alt="`QR Code ${isQris ? 'QRIS' : ewalletDisplayLabel} RiasKu`"
                class="qris-image"
                width="220"
                height="220"
                @error="remoteQrFailed = true"
              />
              <div v-else class="qr-placeholder">
                <AppIcon name="barcode" :size="48" />
                <span>{{ isQris ? 'Menyiapkan QRIS Dinamis…' : `Menyiapkan QR ${ewalletDisplayLabel}…` }}</span>
              </div>
            </div>
            <p class="qris-note">
              {{ isQris
                ? "Mendukung GoPay, OVO, DANA, ShopeePay, BCA Mobile, Livin' Mandiri, dan semua aplikasi berlogo QRIS."
                : 'Scan QR Code ini menggunakan aplikasi e-wallet Anda atau klik tombol pembayaran langsung di bawah.'
              }}
            </p>
          </div>

          <!-- Virtual Account -->
          <div v-else-if="isVa" class="va-card">
            <span class="stock-pill pill-info va-badge">{{ bankName }}</span>
            <div class="va-number-box">
              <span class="va-label">{{ payment.biller_code ? 'Nomor Pelanggan / Bill Key' : 'Nomor Virtual Account' }}</span>
              <div class="va-copy-row">
                <span id="va-code-value" class="va-code tabular-nums">{{ payment.va_number || payment.bill_key }}</span>
                <span class="copy-control">
                  <button
                    class="button button-soft button-sm"
                    type="button"
                    @click="copyToClipboard(payment.va_number || payment.bill_key, payment.biller_code ? 'Bill Key' : 'Nomor VA')"
                  >
                    <AppIcon name="copy" :size="15" />
                    <span>Salin</span>
                  </button>
                  <span
                    class="copy-live-status"
                    :class="{ visible: Boolean(copyStatus), failed: copyFailed }"
                    role="status"
                  >{{ copyStatus }}</span>
                </span>
              </div>
              <div v-if="payment.biller_code" class="biller-info">
                <span>Kode Perusahaan Mandiri: <strong class="tabular-nums">{{ payment.biller_code }}</strong> (RiasKu)</span>
              </div>
            </div>
          </div>

          <div v-if="payment.deeplink_url" class="ewallet-action-box">
            <a :href="payment.deeplink_url" target="_blank" rel="noopener noreferrer" class="button button-primary button-full">
              <span>Buka Pembayaran E-Wallet</span>
              <AppIcon name="external" :size="16" />
            </a>
          </div>

          <!-- Simulator -->
          <div v-if="!isCod && canSimulate" class="simulator-box">
            <span class="simulator-title">
              <AppIcon name="bolt" :size="16" />
              <span>{{ isSandboxMode ? 'Simulator Midtrans Sandbox' : 'Simulator Pembayaran Lokal' }}</span>
            </span>
            <p>
              {{ isSandboxMode
                ? 'Klik tombol di bawah untuk langsung menyimulasikan pembayaran berhasil di mode Sandbox:'
                : 'Klik tombol di bawah untuk melunasi langsung secara lokal:'
              }}
            </p>
            <button
              class="button button-primary button-full"
              type="button"
              :disabled="isSimulating"
              @click="handleSimulatePay"
            >
              <AppIcon name="check" :size="17" />
              <span>{{ isSimulating ? 'Memproses Simulasi…' : 'Simulasikan Pembayaran Sukses' }}</span>
            </button>
            <p v-if="simulationMessage" class="notice-message" role="status">{{ simulationMessage }}</p>
          </div>

          <div v-if="payment.instructions?.length" class="instructions-accordion">
            <h2>Panduan Cara Pembayaran</h2>
            <ol>
              <li v-for="(step, idx) in payment.instructions" :key="idx">{{ step }}</li>
            </ol>
          </div>

          <div v-if="!isCod && !isLocalSimulation" class="realtime-status-box">
            <div class="status-poll-indicator">
              <span class="poll-dot" aria-hidden="true"></span>
              <small>Auto-sync aktif: memantau pelunasan dari Midtrans secara berkala…</small>
            </div>
            <button
              class="button button-outline button-full"
              type="button"
              :disabled="isCheckingStatus"
              @click="handleCheckStatus(true)"
            >
              <AppIcon name="refresh" :size="16" />
              <span>{{ isCheckingStatus ? 'Memeriksa ke Midtrans…' : 'Cek Status Pembayaran Sekarang' }}</span>
            </button>
            <p v-if="syncMessage" class="notice-message sync-notice" role="status">{{ syncMessage }}</p>
          </div>

          <div v-if="!isCod && isSandboxMode" class="sandbox-helper-box">
            <span class="helper-label">
              <AppIcon name="wrench" :size="15" />
              <span>Midtrans Sandbox Simulator</span>
            </span>
            <p>{{ midtransSimulatorInfo.hint }}</p>
            <div class="sandbox-actions-row">
              <a
                :href="midtransSimulatorInfo.url"
                target="_blank"
                rel="noopener noreferrer"
                class="button button-outline button-sm"
              >
                <span>{{ midtransSimulatorInfo.label }}</span>
                <AppIcon name="external" :size="15" />
              </a>
              <span v-if="payment.qr_url" class="copy-control">
                <button
                  class="button button-soft button-sm"
                  type="button"
                  @click="copyToClipboard(payment.qr_url, 'URL QR Code')"
                >
                  Salin URL QR
                </button>
                <span
                  v-if="!isVa"
                  class="copy-live-status"
                  :class="{ visible: Boolean(copyStatus), failed: copyFailed }"
                  role="status"
                >{{ copyStatus }}</span>
              </span>
            </div>
          </div>
        </div>
      </div>

      <footer class="modal-footer">
        <button class="button button-outline" type="button" @click="goToTracking">Cek Pelacakan Pesanan</button>
        <button class="button button-secondary" type="button" @click="closeModal">Tutup</button>
      </footer>
    </div>
  </dialog>
</template>

<style scoped>
.payment-dialog {
  border: 0;
  padding: 0;
  background: transparent;
  width: min(540px, calc(100vw - 24px));
  max-width: 540px;
  max-height: 92dvh;
  margin: auto;
  overflow: visible;
}

.payment-dialog:modal {
  overscroll-behavior: contain;
}

.payment-dialog::backdrop {
  background: rgb(63 38 48 / 0.56);
  backdrop-filter: blur(4px);
  overscroll-behavior: contain;
}

.payment-modal {
  background: var(--c-surface);
  color: var(--c-text);
  border: 1px solid var(--c-border);
  border-radius: var(--r-lg);
  width: 100%;
  max-height: 92dvh;
  display: flex;
  flex-direction: column;
  box-shadow: var(--shadow-2);
  overflow: hidden;
}

.modal-header {
  padding: var(--s-4) var(--s-5);
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: var(--s-3);
  border-bottom: 1px solid var(--c-border);
}

.modal-kicker {
  display: block;
  font-size: var(--fs-13);
  font-weight: 700;
  color: var(--c-primary);
}

.modal-title {
  margin: 2px 0 0;
  font-family: var(--font-display);
  font-size: var(--fs-20);
  color: var(--c-text);
}

.modal-close-btn {
  width: var(--tap);
  height: var(--tap);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--c-border);
  border-radius: var(--r-pill);
  background: var(--c-surface);
  color: var(--c-text);
  flex: 0 0 auto;
}

.modal-body {
  padding: var(--s-4) var(--s-5);
  overflow-y: auto;
  overscroll-behavior: contain;
}

.payment-instructions-wrap {
  display: flex;
  flex-direction: column;
  gap: var(--s-4);
}

.payment-amount-box {
  padding: var(--s-4);
  border-radius: var(--r-md);
  background: var(--c-surface-2);
  border: 1px solid var(--c-border);
  text-align: center;
}

.payment-amount-box span {
  display: block;
  font-size: var(--fs-13);
  color: var(--c-text-2);
}

.payment-amount-box strong {
  display: block;
  margin: 4px 0;
  font-size: var(--fs-24);
  color: var(--c-primary);
}

.payment-amount-box small {
  font-size: var(--fs-13);
  color: var(--c-text-2);
}

.cod-instruction-card {
  padding: var(--s-4);
  border: 1px solid var(--c-border);
  border-radius: var(--r-md);
  background: var(--c-bg);
  display: flex;
  flex-direction: column;
  gap: var(--s-2);
  font-size: var(--fs-14);
}

.cod-instruction-card p {
  margin: 0;
}

.cod-checklist {
  list-style: none;
  margin: var(--s-1) 0 0;
  padding: var(--s-3);
  border-radius: var(--r-sm);
  background: var(--c-success-soft);
  color: var(--c-success);
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.cod-checklist li {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  font-size: var(--fs-13);
}

.qris-card,
.va-card {
  padding: var(--s-4);
  border: 1px solid var(--c-border);
  border-radius: var(--r-md);
  background: var(--c-surface);
}

.qris-card {
  text-align: center;
}

.qris-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: var(--s-3);
}

.qris-logo {
  font-size: var(--fs-18);
  font-weight: 800;
  color: var(--c-text);
}

.qris-visual {
  display: flex;
  justify-content: center;
  margin: var(--s-2) 0;
}

.qris-image {
  width: 220px;
  height: 220px;
  aspect-ratio: 1 / 1;
  object-fit: contain;
  border-radius: var(--r-sm);
  box-shadow: var(--shadow-1);
  background: #ffffff;
  padding: var(--s-2);
}

.qr-placeholder {
  width: 220px;
  height: 220px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--s-2);
  color: var(--c-text-2);
  border: 1px dashed var(--c-border);
  border-radius: var(--r-sm);
  font-size: var(--fs-13);
}

.qris-note {
  margin: var(--s-3) 0 0;
  font-size: var(--fs-13);
  color: var(--c-text-2);
  line-height: 1.5;
}

.va-badge {
  margin-bottom: var(--s-3);
}

.va-label {
  font-size: var(--fs-13);
  color: var(--c-text-2);
}

.va-copy-row {
  margin-top: 6px;
  padding: var(--s-2) var(--s-3);
  border: 1px solid var(--c-border);
  border-radius: var(--r-sm);
  background: var(--c-bg);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--s-2);
}

.va-code {
  font-size: var(--fs-18);
  font-weight: 700;
  color: var(--c-text);
  word-break: break-all;
}

.copy-control {
  position: relative;
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
}

.copy-live-status {
  position: absolute;
  bottom: calc(100% + 6px);
  right: 0;
  white-space: nowrap;
  font-size: var(--fs-12);
  font-weight: 600;
  color: var(--c-on-primary);
  background: var(--c-success);
  padding: 4px 8px;
  border-radius: var(--r-sm);
  opacity: 0;
  pointer-events: none;
  transition: opacity var(--dur-1) var(--ease);
}

.copy-live-status.visible {
  opacity: 1;
}

.copy-live-status.failed {
  background: var(--c-danger);
}

.biller-info {
  margin-top: var(--s-2);
  font-size: var(--fs-14);
  color: var(--c-text-2);
}

.button-full {
  width: 100%;
}

.instructions-accordion {
  padding: var(--s-4);
  border-radius: var(--r-md);
  background: var(--c-surface-2);
}

.instructions-accordion h2 {
  margin: 0 0 var(--s-2);
  font-size: var(--fs-14);
  font-weight: 700;
  color: var(--c-text);
}

.instructions-accordion ol {
  margin: 0;
  padding-left: var(--s-5);
  font-size: var(--fs-14);
  color: var(--c-text-2);
  line-height: 1.55;
}

.realtime-status-box {
  padding: var(--s-3) var(--s-4);
  border-radius: var(--r-md);
  background: var(--c-success-soft);
  color: var(--c-success);
  display: flex;
  flex-direction: column;
  gap: var(--s-2);
}

.status-poll-indicator {
  display: flex;
  align-items: center;
  gap: var(--s-2);
  font-size: var(--fs-13);
}

.poll-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--c-success);
  flex: 0 0 auto;
}

.simulator-box {
  padding: var(--s-4);
  border-radius: var(--r-md);
  background: var(--c-warning-soft);
  color: var(--c-warning);
  display: flex;
  flex-direction: column;
  gap: var(--s-2);
}

.simulator-title,
.helper-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: var(--fs-13);
  font-weight: 700;
}

.simulator-box p,
.sandbox-helper-box p {
  margin: 0;
  font-size: var(--fs-13);
  line-height: 1.5;
}

.sandbox-helper-box {
  padding: var(--s-3) var(--s-4);
  border: 1px dashed var(--c-border);
  border-radius: var(--r-md);
  background: var(--c-bg);
  color: var(--c-text-2);
  display: flex;
  flex-direction: column;
  gap: var(--s-2);
}

.sandbox-actions-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--s-2);
}

.payment-success-card {
  text-align: center;
  padding: var(--s-6) var(--s-3);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--s-3);
}

.success-icon {
  width: 56px;
  height: 56px;
  border-radius: var(--r-pill);
  background: var(--c-success-soft);
  color: var(--c-success);
  display: grid;
  place-items: center;
}

.payment-success-card h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: var(--fs-24);
  color: var(--c-success);
}

.payment-success-card p {
  margin: 0;
  font-size: var(--fs-14);
  color: var(--c-text-2);
}

.modal-footer {
  padding: var(--s-3) var(--s-5);
  border-top: 1px solid var(--c-border);
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: var(--s-2);
  background: var(--c-bg);
}
</style>
