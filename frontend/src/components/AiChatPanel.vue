<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import ProductImage from '@/components/ProductImage.vue'
import { useVoiceAssistant } from '@/composables/useVoiceAssistant'
import { useAiChatStore } from '@/stores/aiChat'
import { useCartStore } from '@/stores/cart'
import { useUiStore } from '@/stores/ui'
import { formatChatMarkdown } from '@/utils/formatChatMarkdown'
import { formatRupiah } from '@/utils/currency'

const props = defineProps({
  mode: { type: String, default: 'page' }, // 'modal' | 'page'
  contextProductId: { type: [Number, String], default: null },
  initialPrompt: { type: String, default: '' },
})

const emit = defineEmits(['navigate'])

const router = useRouter()
const aiChat = useAiChatStore()
const cart = useCartStore()
const ui = useUiStore()
const voice = useVoiceAssistant()

const question = ref('')
const composerInput = ref(null)
const messagesContainer = ref(null)
const quickCartFeedback = ref('')
const copiedMessageId = ref(null)

const desktopSidebarOpen = ref(true)
const mobileSidebarOpen = ref(false)
const historySearch = ref('')
const renamingToken = ref(null)
const renameDraft = ref('')
const keyboardInset = ref(0)

const STARTER_META = [
  { tag: 'Kulit & Shade', hint: 'Cocokkan tekstur & warna shade' },
  { tag: 'Jasa Rias', hint: 'Paket wisuda, lamaran & pengantin' },
  { tag: 'Stok & Pre-Order', hint: 'Cek produk PO & estimasi hari' },
  { tag: 'Order & COD', hint: 'Info bayar Surabaya & cek resi' },
]

const starterCards = computed(() => {
  return aiChat.suggestions.slice(0, 4).map((prompt, idx) => ({
    prompt,
    tag: STARTER_META[idx]?.tag || 'Rekomendasi',
    hint: STARTER_META[idx]?.hint || 'Tanyakan langsung ke Asisten AI',
  }))
})

const hasConversationTurns = computed(() => {
  return aiChat.messages.some((m) => m.role === 'user')
})

const latestFollowUps = computed(() => {
  for (let i = aiChat.messages.length - 1; i >= 0; i--) {
    const msg = aiChat.messages[i]
    if (msg.role === 'assistant' && Array.isArray(msg.follow_up_suggestions) && msg.follow_up_suggestions.length > 0) {
      return msg.follow_up_suggestions
    }
  }
  return []
})

const groupedSessions = computed(() => {
  const query = historySearch.value.trim().toLowerCase()
  const filtered = query
    ? aiChat.sessions.filter((s) => (
        String(s.title || '').toLowerCase().includes(query)
        || String(s.last_message_preview || '').toLowerCase().includes(query)
      ))
    : aiChat.sessions

  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const startOfYesterday = startOfToday - 86400000
  const startOfLast7Days = startOfToday - 7 * 86400000

  const buckets = {
    today: { label: 'Hari Ini', items: [] },
    yesterday: { label: 'Kemarin', items: [] },
    week: { label: '7 Hari Terakhir', items: [] },
    older: { label: 'Lebih Lama', items: [] },
  }

  for (const s of filtered) {
    const ts = s.last_message_at ? new Date(s.last_message_at).getTime() : startOfToday
    if (ts >= startOfToday) buckets.today.items.push(s)
    else if (ts >= startOfYesterday) buckets.yesterday.items.push(s)
    else if (ts >= startOfLast7Days) buckets.week.items.push(s)
    else buckets.older.items.push(s)
  }

  return Object.values(buckets).filter((group) => group.items.length > 0)
})

function providerChipLabel(provider) {
  switch (provider) {
    case 'gemini': return 'Gemini AI'
    case 'groq': return 'Groq Llama'
    case 'openrouter': return 'OpenRouter'
    case 'fallback': return 'RiasKu Smart AI'
    default: return ''
  }
}

function resizeTextarea() {
  const el = composerInput.value
  if (!el) return
  el.style.height = 'auto'
  el.style.height = `${Math.min(el.scrollHeight, 150)}px`
}

function scrollToBottom() {
  nextTick(() => {
    if (!messagesContainer.value) return
    if (hasConversationTurns.value) {
      messagesContainer.value.scrollTop = messagesContainer.value.scrollHeight
    } else {
      messagesContainer.value.scrollTop = 0
    }
  })
}

watch(() => aiChat.messages.length, scrollToBottom)
watch(() => aiChat.isLoading, scrollToBottom)
watch(question, () => nextTick(resizeTextarea))

async function handleSend(textOverride = null) {
  const raw = typeof textOverride === 'string' ? textOverride : question.value
  const trimmed = String(raw || '').trim()
  if (trimmed.length < 2 || aiChat.isLoading) return

  voice.abortListening()
  voice.clearVoiceError()

  if (!textOverride) {
    question.value = ''
    nextTick(resizeTextarea)
  }

  const replyMsg = await aiChat.sendMessage(trimmed, {
    contextProductId: props.contextProductId || null,
  })

  if (!replyMsg && !textOverride && aiChat.error) {
    question.value = trimmed
    nextTick(resizeTextarea)
  }
}

function handleComposerKeydown(event) {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault()
    handleSend()
  }
}

function handleMicToggle() {
  if (voice.isListening.value) {
    voice.stopListening()
    return
  }
  const baseText = question.value.trim()
  voice.startListening({
    onInterim: (spoken) => {
      question.value = baseText ? `${baseText} ${spoken}` : spoken
    },
    onFinal: (spoken) => {
      question.value = baseText ? `${baseText} ${spoken}` : spoken
      nextTick(resizeTextarea)
    },
  })
}

function handleStartNewChat() {
  voice.abortListening()
  voice.clearVoiceError()
  aiChat.startNewChat()
  mobileSidebarOpen.value = false
  nextTick(() => composerInput.value?.focus())
}

async function handleSelectSession(token) {
  voice.abortListening()
  voice.clearVoiceError()
  await aiChat.selectSession(token)
  mobileSidebarOpen.value = false
}

function beginRename(sessionItem) {
  renamingToken.value = sessionItem.session_token
  renameDraft.value = sessionItem.title || ''
}

function cancelRename() {
  renamingToken.value = null
  renameDraft.value = ''
}

async function submitRename(token) {
  const clean = renameDraft.value.trim()
  renamingToken.value = null
  if (!clean) return
  await aiChat.renameSession(token, clean)
}

async function handleDeleteSession(sessionItem) {
  await aiChat.deleteSession(sessionItem.session_token)
}

async function copyMessage(message) {
  const content = String(message?.content || '')
  if (!content) return
  try {
    await navigator.clipboard.writeText(content)
    copiedMessageId.value = message.id
    setTimeout(() => {
      if (copiedMessageId.value === message.id) copiedMessageId.value = null
    }, 1800)
  } catch {
    copiedMessageId.value = null
  }
}

function stockPillClass(product) {
  if (product.stock_label === 'Tersedia') return 'pill-ready'
  if (product.stock_label === 'Pre-Order') return 'pill-preorder'
  return 'pill-empty'
}

function stockBadgeText(product) {
  if (product.stock_label === 'Pre-Order') {
    return product.preorder_estimate_days
      ? `Pre-Order · ${product.preorder_estimate_days}h`
      : 'Pre-Order'
  }
  return product.stock_label || 'Tersedia'
}

function handleQuickCart(product) {
  if (product.type === 'service') {
    if (props.mode === 'modal') {
      ui.closeModal()
    }
    emit('navigate')
    router.push('/consultation')
    return
  }
  if (product.stock_label === 'Stok Habis') return
  const variant = product.default_variant_id
    ? {
        id: product.default_variant_id,
        name: product.default_variant_name || 'Standar',
        stock: product.default_variant_stock ?? 0,
        price: product.retail_price,
      }
    : null
  const added = cart.addItem(product, 1, variant)
  if (!added) return
  quickCartFeedback.value = `${product.name} ditambahkan ke keranjang.`
  setTimeout(() => { quickCartFeedback.value = '' }, 2500)
}

function openProductDetail(productId) {
  if (props.mode === 'modal') {
    ui.closeModal()
  }
  emit('navigate')
  router.push(`/products/${productId}`)
}

function openFullPage() {
  voice.stopListening()
  voice.clearVoiceError()
  ui.closeModal()
  router.push('/ai-assistant')
}

function updateViewportInset() {
  if (typeof window === 'undefined' || !window.visualViewport) return
  const diff = Math.max(0, Math.round(window.innerHeight - window.visualViewport.height - window.visualViewport.offsetTop))
  keyboardInset.value = diff > 90 ? diff : 0
}

watch(
  () => props.initialPrompt,
  (val) => {
    if (val) {
      question.value = String(val)
      nextTick(resizeTextarea)
    }
  },
  { immediate: true },
)

onMounted(async () => {
  window.visualViewport?.addEventListener('resize', updateViewportInset)
  window.visualViewport?.addEventListener('scroll', updateViewportInset)
  await aiChat.initSession()
  nextTick(resizeTextarea)
  scrollToBottom()
})

onBeforeUnmount(() => {
  window.visualViewport?.removeEventListener('resize', updateViewportInset)
  window.visualViewport?.removeEventListener('scroll', updateViewportInset)
})
</script>

<template>
  <div
    class="ai-chat-panel"
    :class="[
      `mode-${mode}`,
      {
        'sidebar-collapsed': mode === 'page' && !desktopSidebarOpen,
        'mobile-drawer-open': mode === 'page' && mobileSidebarOpen,
      },
    ]"
    :style="keyboardInset ? { '--keyboard-inset': `${keyboardInset}px` } : undefined"
  >
    <!-- SIDEBAR / DRAWER RIWAYAT MULTI-SESI (Mode Halaman Penuh) -->
    <template v-if="mode === 'page'">
      <div
        v-if="mobileSidebarOpen"
        class="ai-sidebar-backdrop"
        aria-hidden="true"
        @click="mobileSidebarOpen = false"
      ></div>

      <aside class="ai-history-sidebar" aria-label="Riwayat percakapan AI">
        <div class="ai-sidebar-top">
          <button
            type="button"
            class="button button-primary ai-new-chat-btn"
            @click="handleStartNewChat"
          >
            <AppIcon name="plus" :size="17" />
            <span>Obrolan Baru</span>
          </button>
          <button
            type="button"
            class="ai-sidebar-close-mobile"
            aria-label="Tutup riwayat"
            @click="mobileSidebarOpen = false"
          >
            <AppIcon name="x" :size="20" />
          </button>
        </div>

        <label class="ai-sidebar-search">
          <AppIcon name="search" :size="16" class="search-ico" />
          <input
            v-model="historySearch"
            type="search"
            placeholder="Cari riwayat obrolan…"
            aria-label="Cari riwayat obrolan"
          />
        </label>

        <div class="ai-sessions-scroll">
          <p v-if="aiChat.isLoadingSessions && !aiChat.sessions.length" class="ai-sessions-empty">
            Memuat riwayat sesi…
          </p>
          <div v-else-if="!groupedSessions.length" class="ai-sessions-empty">
            Belum ada riwayat tersimpan. Mulai obrolan baru dan setiap sesi otomatis tersimpan di sini.
          </div>

          <div v-for="group in groupedSessions" :key="group.label" class="ai-session-group">
            <span class="ai-session-group-label">{{ group.label }}</span>

            <div
              v-for="item in group.items"
              :key="item.session_token"
              class="ai-session-row"
              :class="{ active: aiChat.sessionToken === item.session_token }"
            >
              <form
                v-if="renamingToken === item.session_token"
                class="ai-session-rename-form"
                @submit.prevent="submitRename(item.session_token)"
              >
                <input
                  v-model="renameDraft"
                  type="text"
                  maxlength="115"
                  aria-label="Ubah judul sesi"
                  @keyup.escape="cancelRename"
                />
                <button type="submit" aria-label="Simpan judul">
                  <AppIcon name="check" :size="16" />
                </button>
              </form>

              <template v-else>
                <button
                  type="button"
                  class="ai-session-select"
                  @click="handleSelectSession(item.session_token)"
                >
                  <strong class="ai-session-title">{{ item.title }}</strong>
                  <small v-if="item.last_message_preview" class="ai-session-preview">
                    {{ item.last_message_preview }}
                  </small>
                </button>
                <div class="ai-session-actions">
                  <button
                    type="button"
                    class="ai-session-icon-btn"
                    title="Ubah judul"
                    aria-label="Ubah judul sesi"
                    @click.stop="beginRename(item)"
                  >
                    <AppIcon name="edit" :size="16" />
                  </button>
                  <button
                    type="button"
                    class="ai-session-icon-btn danger"
                    title="Hapus percakapan"
                    aria-label="Hapus sesi"
                    @click.stop="handleDeleteSession(item)"
                  >
                    <AppIcon name="trash" :size="16" />
                  </button>
                </div>
              </template>
            </div>
          </div>
        </div>
      </aside>
    </template>

    <!-- MAIN CHAT STAGE -->
    <div class="ai-stage-main">
      <div class="ai-panel-toolbar">
        <div class="ai-toolbar-left">
          <button
            v-if="mode === 'page'"
            type="button"
            class="ai-sidebar-toggle-btn"
            aria-label="Tampilkan atau sembunyikan riwayat"
            @click="desktopSidebarOpen = !desktopSidebarOpen; mobileSidebarOpen = !mobileSidebarOpen"
          >
            <AppIcon name="menu" :size="18" />
            <span>Riwayat</span>
          </button>

          <div class="ai-toolbar-title-wrap">
            <span class="online-dot"></span>
            <strong v-if="mode === 'page'" class="ai-stage-title">
              {{ aiChat.activeSessionTitle || 'Asisten RiasKu' }}
            </strong>
            <span v-else class="ai-stage-subtitle">Terhubung ke Katalog RiasKu</span>
          </div>
        </div>

        <div v-if="mode === 'modal'" class="ai-toolbar-actions">
          <button type="button" class="ai-toolbar-btn" @click="handleStartNewChat">
            <AppIcon name="refresh" :size="15" />
            <span>Obrolan Baru</span>
          </button>
          <button type="button" class="ai-toolbar-btn primary-link" @click="openFullPage">
            <span>Layar Penuh</span>
            <AppIcon name="arrow-up-right" :size="15" />
          </button>
        </div>
      </div>

      <!-- Modal Quick Suggestions -->
      <div v-if="mode === 'modal'" class="chat-suggestions" aria-label="Saran pertanyaan">
        <button
          v-for="prompt in aiChat.suggestions"
          :key="prompt"
          type="button"
          class="filter-pill suggestion-pill"
          :disabled="aiChat.isLoading"
          @click="handleSend(prompt)"
        >
          {{ prompt }}
        </button>
      </div>

      <!-- Message Stream -->
      <div
        ref="messagesContainer"
        class="chat-messages"
        :class="{ 'modal-chat-messages': mode === 'modal', 'page-chat-messages': mode === 'page' }"
        aria-live="polite"
      >
        <div class="chat-stream-inner">
          <div v-if="aiChat.isHydrating" class="ai-hydrating-note">Memuat riwayat percakapan…</div>

          <!-- Welcome Hero (Page Mode) -->
          <div v-if="mode === 'page' && !hasConversationTurns && !aiChat.isHydrating" class="ai-welcome-hero">
            <div class="ai-welcome-orb" aria-hidden="true">
              <AppIcon name="sparkles" :size="26" />
            </div>
            <h1>Ada yang bisa RiasKu bantu hari ini?</h1>
            <p>
              Konsultasikan kecocokan shade, kandungan produk, ketersediaan stok &amp; Pre-Order, booking rias Surabaya, hingga status pesanan Anda.
            </p>

            <div class="ai-starter-grid">
              <button
                v-for="card in starterCards"
                :key="card.prompt"
                type="button"
                class="ai-starter-card"
                :disabled="aiChat.isLoading"
                @click="handleSend(card.prompt)"
              >
                <span class="starter-tag">{{ card.tag }}</span>
                <strong>{{ card.prompt }}</strong>
                <small>{{ card.hint }}</small>
              </button>
            </div>
          </div>

          <!-- Bubbles -->
          <template v-for="message in aiChat.messages" :key="message.id">
            <div
              v-if="!(mode === 'page' && !hasConversationTurns && message.id === 'welcome')"
              :class="['chat-bubble', message.role]"
            >
              <div v-if="message.role === 'assistant'" class="assistant-msg-shell">
                <div class="assistant-msg-avatar" aria-hidden="true">
                  <AppIcon name="sparkles" :size="18" />
                </div>
                <div class="assistant-msg-body">
                  <!-- eslint-disable-next-line vue/no-v-html -->
                  <div class="chat-bubble-markdown" v-html="formatChatMarkdown(message.content)"></div>

                  <!-- Kartu Rekomendasi Produk Nyata (seragam 1:1 ProductImage) -->
                  <div v-if="message.recommended_products?.length" class="ai-rec-grid">
                    <div v-for="prod in message.recommended_products" :key="prod.id" class="ai-rec-card">
                      <div class="ai-rec-thumb">
                        <ProductImage
                          :src="prod.image_url || ''"
                          :alt="prod.name"
                          :fallback-art="prod.art || 'cushion'"
                          width="96"
                          height="96"
                          loading="lazy"
                        />
                      </div>
                      <div class="ai-rec-info">
                        <strong>{{ prod.name }}</strong>
                        <div class="ai-rec-meta">
                          <span class="ai-rec-price tabular-nums">{{ prod.price_label || formatRupiah(prod.retail_price) }}</span>
                          <span class="stock-pill" :class="stockPillClass(prod)">{{ stockBadgeText(prod) }}</span>
                        </div>
                        <div class="ai-rec-actions">
                          <button type="button" class="button button-outline button-sm" @click="openProductDetail(prod.id)">
                            Lihat Produk
                          </button>
                          <button
                            v-if="prod.type === 'service'"
                            type="button"
                            class="button button-primary button-sm"
                            @click="() => { if (mode === 'modal') ui.closeModal(); router.push('/consultation') }"
                          >
                            Konsultasi
                          </button>
                          <button
                            v-else
                            type="button"
                            class="button button-soft button-sm"
                            :disabled="prod.stock_label === 'Stok Habis'"
                            @click="handleQuickCart(prod)"
                          >
                            {{ prod.stock_label === 'Pre-Order' ? '+ PO' : (prod.stock_label === 'Stok Habis' ? 'Habis' : '+ Keranjang') }}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div class="msg-action-bar">
                    <button type="button" class="msg-action-btn" @click="copyMessage(message)">
                      <AppIcon :name="copiedMessageId === message.id ? 'check' : 'copy'" :size="15" />
                      <span>{{ copiedMessageId === message.id ? 'Disalin' : 'Salin' }}</span>
                    </button>

                    <span v-if="providerChipLabel(message.provider)" class="msg-provider-tag">
                      {{ providerChipLabel(message.provider) }}
                    </span>
                  </div>
                </div>
              </div>

              <p v-else class="chat-bubble-text">{{ message.content }}</p>
            </div>
          </template>

          <div v-if="aiChat.isLoading" class="chat-bubble assistant ai-typing-bubble">
            <div class="assistant-msg-shell">
              <div class="assistant-msg-avatar" aria-hidden="true">
                <AppIcon name="sparkles" :size="18" />
              </div>
              <div class="typing-dots">
                <span>Asisten RiasKu sedang menyiapkan jawaban</span>
                <i></i><i></i><i></i>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Sticky Bottom Composer Dock -->
      <div class="ai-composer-dock">
        <div class="ai-composer-inner">
          <div v-if="latestFollowUps.length && !aiChat.isLoading" class="ai-followups">
            <button
              v-for="follow in latestFollowUps"
              :key="follow"
              type="button"
              class="filter-pill followup-chip"
              @click="handleSend(follow)"
            >
              {{ follow }}
            </button>
          </div>

          <p v-if="quickCartFeedback" class="form-notice notice-success" role="status">
            {{ quickCartFeedback }}
          </p>
          <p v-if="aiChat.error" class="form-error" role="alert">
            {{ aiChat.error }}
          </p>
          <p v-if="voice.voiceError.value" class="form-error" role="alert">
            {{ voice.voiceError.value }}
          </p>

          <div v-if="voice.isListening.value" class="ai-stt-banner" role="status">
            <span class="stt-live-dot" aria-hidden="true"></span>
            <span class="stt-live-text">
              Mendengarkan suara Anda (Bahasa Indonesia){{ voice.interimTranscript.value ? `: “${voice.interimTranscript.value}”` : '…' }}
            </span>
            <button type="button" class="button button-outline button-sm" @click="voice.stopListening()">Selesai</button>
          </div>

          <form class="ai-pill-composer" @submit.prevent="handleSend()">
            <textarea
              ref="composerInput"
              v-model="question"
              class="ai-composer-textarea"
              rows="1"
              maxlength="1000"
              placeholder="Tulis pertanyaan produk, shade, Pre-Order, atau COD…"
              aria-label="Pesan untuk asisten AI"
              :disabled="aiChat.isLoading"
              @keydown="handleComposerKeydown"
            ></textarea>

            <div class="ai-composer-buttons">
              <button
                type="button"
                class="ai-icon-action"
                :class="{ recording: voice.isListening.value }"
                :title="voice.isListening.value ? 'Hentikan dikte suara' : 'Bicara ke teks (Bahasa Indonesia)'"
                :aria-label="voice.isListening.value ? 'Hentikan rekaman suara' : 'Input suara ke teks'"
                :disabled="aiChat.isLoading"
                @click="handleMicToggle"
              >
                <AppIcon :name="voice.isListening.value ? 'stop' : 'mic'" :size="18" />
              </button>

              <button
                class="ai-send-circle"
                type="submit"
                aria-label="Kirim pesan"
                :disabled="aiChat.isLoading || question.trim().length < 2"
              >
                <AppIcon name="send" :size="18" />
              </button>
            </div>
          </form>

          <p v-if="mode === 'page'" class="ai-composer-footnote">
            Asisten RiasKu merujuk data katalog &amp; pesanan nyata.
          </p>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ai-chat-panel {
  --keyboard-inset: 0px;
  display: flex;
  flex-direction: column;
  width: 100%;
  color: var(--c-text);
}

.ai-chat-panel.mode-modal {
  gap: var(--s-3);
  height: min(72dvh, 600px);
}

.ai-chat-panel.mode-page {
  position: relative;
  flex: 1 1 auto;
  height: calc(100dvh - var(--header-h) - var(--tabbar-h) - env(safe-area-inset-bottom, 0px));
  overflow: hidden;
  background: var(--c-bg);
}

@media (min-width: 1024px) {
  .ai-chat-panel.mode-page {
    display: grid;
    grid-template-columns: 290px minmax(0, 1fr);
    height: calc(100dvh - var(--header-h));
  }

  .ai-chat-panel.mode-page.sidebar-collapsed {
    grid-template-columns: 0 minmax(0, 1fr);
  }
}

/* History Sidebar (Mobile Slide-Over Drawer / Desktop Rail) */
.ai-sidebar-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1180;
  background: rgb(63 38 48 / 0.45);
}

.ai-history-sidebar {
  position: fixed;
  top: 0;
  left: 0;
  bottom: 0;
  z-index: 1200;
  width: min(86vw, 310px);
  display: flex;
  flex-direction: column;
  gap: var(--s-3);
  padding: var(--s-4);
  border-right: 1px solid var(--c-border);
  background: var(--c-surface);
  transform: translateX(-105%);
  transition: transform var(--dur-2) var(--ease);
  overscroll-behavior: contain;
}

.ai-chat-panel.mobile-drawer-open .ai-history-sidebar {
  transform: translateX(0);
}

@media (min-width: 1024px) {
  .ai-sidebar-backdrop {
    display: none;
  }

  .ai-history-sidebar {
    position: static;
    width: auto;
    height: 100%;
    overflow: hidden;
    transform: none;
  }

  .ai-chat-panel.sidebar-collapsed .ai-history-sidebar {
    padding: 0;
    border-right: 0;
    visibility: hidden;
  }
}

.ai-sidebar-top {
  display: flex;
  align-items: center;
  gap: var(--s-2);
}

.ai-new-chat-btn {
  flex: 1 1 auto;
}

.ai-sidebar-close-mobile {
  width: var(--tap);
  height: var(--tap);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--c-border);
  border-radius: var(--r-pill);
  background: var(--c-surface);
  color: var(--c-text);
}

@media (min-width: 1024px) {
  .ai-sidebar-close-mobile {
    display: none;
  }
}

.ai-sidebar-search {
  min-height: var(--tap);
  display: flex;
  align-items: center;
  gap: var(--s-2);
  padding: 0 var(--s-3);
  border: 1px solid var(--c-border);
  border-radius: var(--r-pill);
  background: var(--c-bg);
}

.ai-sidebar-search:focus-within {
  border-color: var(--c-primary);
  box-shadow: 0 0 0 3px rgb(156 74 99 / 0.14);
}

.search-ico {
  color: var(--c-text-3);
  flex: 0 0 auto;
}

.ai-sidebar-search input {
  width: 100%;
  min-width: 0;
  border: 0;
  outline: none;
  background: transparent;
  font-size: var(--fs-16);
  color: var(--c-text);
}

.ai-sessions-scroll {
  flex: 1 1 auto;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: var(--s-4);
  overscroll-behavior: contain;
}

.ai-sessions-empty {
  padding: var(--s-4);
  font-size: var(--fs-14);
  color: var(--c-text-2);
  text-align: center;
}

.ai-session-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.ai-session-group-label {
  padding: 0 var(--s-2);
  font-size: var(--fs-13);
  font-weight: 700;
  color: var(--c-text-2);
}

.ai-session-row {
  display: flex;
  align-items: center;
  gap: var(--s-1);
  padding: 4px;
  border: 1px solid transparent;
  border-radius: var(--r-md);
}

.ai-session-row.active {
  border-color: var(--c-border);
  background: var(--c-surface-2);
}

.ai-session-select {
  flex: 1 1 auto;
  min-width: 0;
  min-height: var(--tap);
  padding: 6px var(--s-2);
  border: 0;
  background: transparent;
  text-align: left;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.ai-session-title {
  font-size: var(--fs-14);
  font-weight: 600;
  color: var(--c-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ai-session-preview {
  font-size: var(--fs-13);
  color: var(--c-text-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ai-session-actions {
  display: flex;
  align-items: center;
  flex: 0 0 auto;
}

.ai-session-icon-btn {
  width: 36px;
  height: 36px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: var(--r-sm);
  background: transparent;
  color: var(--c-text-2);
}

.ai-session-icon-btn:hover {
  background: var(--c-primary-soft);
  color: var(--c-primary);
}

.ai-session-icon-btn.danger:hover {
  background: var(--c-danger-soft);
  color: var(--c-danger);
}

.ai-session-rename-form {
  width: 100%;
  display: flex;
  gap: var(--s-1);
}

.ai-session-rename-form input {
  flex: 1 1 auto;
  min-width: 0;
  min-height: var(--tap);
  padding: 0 var(--s-2);
  border: 1px solid var(--c-primary);
  border-radius: var(--r-sm);
  background: var(--c-surface);
  font-size: var(--fs-16);
}

.ai-session-rename-form button {
  width: var(--tap);
  height: var(--tap);
  border: 0;
  border-radius: var(--r-sm);
  background: var(--c-primary);
  color: var(--c-on-primary);
  display: grid;
  place-items: center;
}

/* Main Stage */
.ai-stage-main {
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
}

.ai-panel-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--s-3);
  padding: var(--s-2) var(--s-4);
  border-bottom: 1px solid var(--c-border);
  background: var(--c-surface);
}

.mode-modal .ai-panel-toolbar {
  padding: 0 0 var(--s-2);
  background: transparent;
}

.ai-toolbar-left {
  display: flex;
  align-items: center;
  gap: var(--s-2);
  min-width: 0;
}

.ai-sidebar-toggle-btn {
  min-height: var(--tap);
  padding: 0 var(--s-3);
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border: 1px solid var(--c-border);
  border-radius: var(--r-pill);
  background: var(--c-surface);
  color: var(--c-text);
  font-size: var(--fs-14);
  font-weight: 600;
  flex: 0 0 auto;
}

.ai-toolbar-title-wrap {
  display: flex;
  align-items: center;
  gap: var(--s-2);
  min-width: 0;
}

.ai-stage-title {
  font-size: var(--fs-16);
  color: var(--c-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ai-stage-subtitle {
  font-size: var(--fs-14);
  font-weight: 600;
  color: var(--c-text-2);
}

.ai-toolbar-actions {
  display: flex;
  align-items: center;
  gap: var(--s-2);
}

.ai-toolbar-btn {
  min-height: var(--tap);
  padding: 0 var(--s-3);
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border: 1px solid var(--c-border);
  border-radius: var(--r-pill);
  background: var(--c-surface);
  color: var(--c-text);
  font-size: var(--fs-13);
  font-weight: 600;
}

.ai-toolbar-btn.primary-link {
  background: var(--c-primary-soft);
  border-color: transparent;
}

.chat-suggestions {
  display: flex;
  gap: var(--s-2);
  overflow-x: auto;
  scrollbar-width: none;
  padding-bottom: 2px;
  flex: 0 0 auto;
}

.chat-suggestions::-webkit-scrollbar {
  display: none;
}

.suggestion-pill {
  font-size: var(--fs-13);
}

/* Messages */
.chat-messages {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: var(--s-4);
  overscroll-behavior: contain;
}

.mode-modal .chat-messages {
  padding: var(--s-2) 0;
}

.chat-stream-inner {
  max-width: 780px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: var(--s-4);
}

.ai-hydrating-note {
  text-align: center;
  font-size: var(--fs-14);
  color: var(--c-text-2);
}

.ai-welcome-hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: var(--s-6) 0 var(--s-4);
  gap: var(--s-3);
}

.ai-welcome-orb {
  width: 56px;
  height: 56px;
  border-radius: var(--r-pill);
  background: var(--c-primary-soft);
  color: var(--c-primary);
  display: grid;
  place-items: center;
}

.ai-welcome-hero h1 {
  margin: 0;
  font-family: var(--font-display);
  font-size: clamp(1.5rem, 1.25rem + 1.2vw, 2rem);
  color: var(--c-text);
}

.ai-welcome-hero p {
  margin: 0;
  max-width: 56ch;
  font-size: var(--fs-16);
  color: var(--c-text-2);
  line-height: var(--lh-normal);
}

.ai-starter-grid {
  width: 100%;
  margin-top: var(--s-3);
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--s-3);
  text-align: left;
}

@media (min-width: 768px) {
  .ai-starter-grid {
    grid-template-columns: 1fr 1fr;
  }
}

.ai-starter-card {
  padding: var(--s-4);
  border: 1px solid var(--c-border);
  border-radius: var(--r-lg);
  background: var(--c-surface);
  display: flex;
  flex-direction: column;
  gap: 6px;
  text-align: left;
  transition: border-color var(--dur-1) var(--ease), background-color var(--dur-1) var(--ease);
}

.ai-starter-card:hover:not(:disabled) {
  border-color: var(--c-primary);
  background: var(--c-surface-2);
}

.starter-tag {
  font-size: var(--fs-13);
  font-weight: 700;
  color: var(--c-primary);
}

.ai-starter-card strong {
  font-size: var(--fs-14);
  color: var(--c-text);
}

.ai-starter-card small {
  font-size: var(--fs-13);
  color: var(--c-text-2);
}

.chat-bubble.user {
  align-self: flex-end;
  max-width: min(85%, 520px);
}

.chat-bubble-text {
  margin: 0;
  padding: var(--s-3) var(--s-4);
  border-radius: var(--r-lg) var(--r-lg) 4px var(--r-lg);
  background: var(--c-primary);
  color: var(--c-on-primary);
  font-size: var(--fs-16);
  line-height: var(--lh-normal);
  white-space: pre-wrap;
}

.chat-bubble.assistant {
  align-self: flex-start;
  width: 100%;
}

.assistant-msg-shell {
  display: flex;
  align-items: flex-start;
  gap: var(--s-3);
}

.assistant-msg-avatar {
  width: 34px;
  height: 34px;
  border-radius: var(--r-pill);
  background: var(--c-primary-soft);
  color: var(--c-primary);
  display: grid;
  place-items: center;
  flex: 0 0 auto;
}

.assistant-msg-body {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: var(--s-3);
}

.chat-bubble-markdown {
  padding: var(--s-3) var(--s-4);
  border: 1px solid var(--c-border);
  border-radius: 4px var(--r-lg) var(--r-lg) var(--r-lg);
  background: var(--c-surface);
  font-size: var(--fs-16);
  line-height: var(--lh-normal);
  color: var(--c-text);
}

.chat-bubble-markdown :deep(p) {
  margin: 0 0 var(--s-2);
}

.chat-bubble-markdown :deep(p:last-child) {
  margin-bottom: 0;
}

.chat-bubble-markdown :deep(ul),
.chat-bubble-markdown :deep(ol) {
  margin: var(--s-2) 0;
  padding-left: var(--s-5);
}

/* Recommended Product Cards Inside Chat */
.ai-rec-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--s-3);
}

@media (min-width: 768px) {
  .ai-rec-grid {
    grid-template-columns: 1fr 1fr;
  }
}

.ai-rec-card {
  display: flex;
  gap: var(--s-3);
  padding: var(--s-3);
  border: 1px solid var(--c-border);
  border-radius: var(--r-md);
  background: var(--c-surface);
}

.ai-rec-thumb {
  width: 76px;
  height: 76px;
  border-radius: var(--r-sm);
  overflow: hidden;
  background: var(--c-surface-2);
  flex: 0 0 auto;
}

.ai-rec-info {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.ai-rec-info strong {
  font-size: var(--fs-14);
  color: var(--c-text);
  line-height: 1.3;
}

.ai-rec-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.ai-rec-price {
  font-size: var(--fs-14);
  font-weight: 700;
  color: var(--c-primary);
}

.ai-rec-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s-2);
  margin-top: auto;
}

.msg-action-bar {
  display: flex;
  align-items: center;
  gap: var(--s-3);
}

.msg-action-btn {
  min-height: 36px;
  padding: 4px var(--s-3);
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border: 1px solid var(--c-border);
  border-radius: var(--r-pill);
  background: var(--c-surface);
  color: var(--c-text-2);
  font-size: var(--fs-13);
  font-weight: 600;
}

.msg-action-btn:hover {
  background: var(--c-surface-2);
  color: var(--c-primary);
}

.msg-provider-tag {
  font-size: var(--fs-13);
  color: var(--c-text-2);
}

.typing-dots {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: var(--s-3) var(--s-4);
  border: 1px solid var(--c-border);
  border-radius: var(--r-lg);
  background: var(--c-surface);
  font-size: var(--fs-14);
  color: var(--c-text-2);
}

.typing-dots i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--c-primary);
  opacity: 0.6;
}

/* Composer Dock (Sticky above mobile keyboard) */
.ai-composer-dock {
  flex: 0 0 auto;
  padding: var(--s-3) var(--s-4);
  padding-bottom: calc(var(--s-3) + var(--keyboard-inset, 0px));
  border-top: 1px solid var(--c-border);
  background: var(--c-surface);
}

.mode-modal .ai-composer-dock {
  padding: var(--s-2) 0 0;
  background: transparent;
}

.ai-composer-inner {
  max-width: 780px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: var(--s-2);
}

.ai-followups {
  display: flex;
  gap: var(--s-2);
  overflow-x: auto;
  scrollbar-width: none;
}

.ai-followups::-webkit-scrollbar {
  display: none;
}

.followup-chip {
  font-size: var(--fs-13);
}

.ai-stt-banner {
  display: flex;
  align-items: center;
  gap: var(--s-2);
  padding: var(--s-2) var(--s-3);
  border-radius: var(--r-md);
  background: var(--c-primary-soft);
  color: var(--c-text);
  font-size: var(--fs-13);
}

.stt-live-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--c-danger);
  flex: 0 0 auto;
}

.stt-live-text {
  flex: 1 1 auto;
}

.ai-pill-composer {
  display: flex;
  align-items: flex-end;
  gap: var(--s-2);
  padding: 6px 6px 6px var(--s-4);
  border: 1px solid var(--c-border);
  border-radius: var(--r-xl);
  background: var(--c-bg);
}

.ai-pill-composer:focus-within {
  border-color: var(--c-primary);
  box-shadow: 0 0 0 3px rgb(156 74 99 / 0.14);
}

.ai-composer-textarea {
  flex: 1 1 auto;
  min-width: 0;
  padding: 10px 0;
  border: 0;
  outline: none;
  background: transparent;
  font-size: var(--fs-16);
  line-height: 1.4;
  resize: none;
  max-height: 150px;
  color: var(--c-text);
}

.ai-composer-textarea::placeholder {
  color: var(--c-text-3);
}

.ai-composer-buttons {
  display: flex;
  align-items: center;
  gap: var(--s-1);
}

.ai-icon-action,
.ai-send-circle {
  width: var(--tap);
  height: var(--tap);
  border-radius: var(--r-pill);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 0;
}

.ai-icon-action {
  background: transparent;
  color: var(--c-text-2);
}

.ai-icon-action:hover:not(:disabled) {
  background: var(--c-surface-2);
  color: var(--c-primary);
}

.ai-icon-action.recording {
  background: var(--c-danger-soft);
  color: var(--c-danger);
}

.ai-send-circle {
  background: var(--c-primary);
  color: var(--c-on-primary);
}

.ai-send-circle:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.ai-composer-footnote {
  margin: 0;
  text-align: center;
  font-size: var(--fs-12);
  color: var(--c-text-2);
}
</style>
