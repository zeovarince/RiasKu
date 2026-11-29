<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useUiStore } from '@/stores/ui'
import { useAuthStore } from '@/stores/auth'
import { useCartStore } from '@/stores/cart'
import { useRouter } from 'vue-router'
import { login as loginRequest, register as registerRequest } from '@/services/authService'
import { createProductReview } from '@/services/reviewService'
import AiChatPanel from '@/components/AiChatPanel.vue'
import AppIcon from '@/components/AppIcon.vue'
import ProductImage from '@/components/ProductImage.vue'

const ui = useUiStore()
const auth = useAuthStore()
const cart = useCartStore()
const router = useRouter()
const modal = computed(() => ui.activeModal)
const authMode = ref('login')
const authForm = ref({ username: '', email: '', password: '', password_confirmation: '' })
const authError = ref('')
const authNotice = ref('')
const authLoading = ref(false)
const reviewRating = ref(5)
const reviewText = ref('')
const reviewTags = ref(['Tahan Seharian'])
const reviewSubmitted = ref(false)
const reviewSubmitting = ref(false)
const reviewError = ref('')

watch(modal, (value) => {
  if (value?.type === 'login' || value?.type === 'register') {
    authMode.value = value.type
    authError.value = ''
    authNotice.value = ''
    authForm.value.password = ''
    authForm.value.password_confirmation = ''
  }
  if (value?.type === 'review') {
    reviewRating.value = 5
    reviewText.value = ''
    reviewTags.value = ['Tahan Seharian']
    reviewSubmitted.value = false
    reviewSubmitting.value = false
    reviewError.value = ''
  }
})

function close() {
  ui.closeModal()
}

function onKeydown(event) {
  if (event.key === 'Escape') close()
}

if (typeof window !== 'undefined') window.addEventListener('keydown', onKeydown)
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))

function openAuth(mode) {
  authMode.value = mode
  authError.value = ''
  authNotice.value = ''
  ui.openModal(mode)
}

async function submitAuth() {
  authError.value = ''
  authNotice.value = ''

  if (authMode.value === 'register' && authForm.value.password !== authForm.value.password_confirmation) {
    authError.value = 'Konfirmasi kata sandi tidak cocok.'
    return
  }

  authLoading.value = true
  try {
    if (authMode.value === 'login') {
      const result = await loginRequest({
        email: authForm.value.email.trim(),
        password: authForm.value.password,
      })
      if (result?.mock) {
        authNotice.value = 'Simulasi berhasil. Hubungkan VITE_USE_MOCK_DATA=false saat endpoint Laravel siap.'
        return
      }
      auth.setSession(result)
      close()
      if (result?.user?.account_type === 'admin') {
        await router.replace('/admin/dashboard')
        return
      }
      await cart.hydrateCart().catch(() => {})
      return
    }

    const result = await registerRequest({
      username: authForm.value.username.trim(),
      email: authForm.value.email.trim(),
      password: authForm.value.password,
      password_confirmation: authForm.value.password_confirmation,
    })
    if (result?.mock) {
      authNotice.value = 'Simulasi berhasil. Hubungkan VITE_USE_MOCK_DATA=false saat endpoint Laravel siap.'
      return
    }
    authMode.value = 'login'
    authForm.value.password = ''
    authForm.value.password_confirmation = ''
    authNotice.value = 'Akun berhasil dibuat. Silakan masuk dengan email dan kata sandi Anda.'
  } catch (error) {
    const errors = error?.response?.data?.errors
    authError.value = errors
      ? Object.values(errors).flat()[0]
      : (error?.response?.data?.message || error?.message || 'Autentikasi belum dapat diproses. Periksa data dan koneksi API.')
  } finally {
    authLoading.value = false
  }
}

function toggleReviewTag(tag) {
  if (reviewTags.value.includes(tag)) {
    reviewTags.value = reviewTags.value.filter((item) => item !== tag)
  } else {
    reviewTags.value = [...reviewTags.value, tag]
  }
}

async function submitReview() {
  if (!reviewText.value.trim()) return

  if (!auth.isAuthenticated) {
    ui.openModal('login')
    return
  }

  const productId = modal.value?.payload?.product?.id
  if (!productId) return

  reviewSubmitting.value = true
  reviewError.value = ''

  try {
    const note = reviewTags.value.length ? `\n\nPoin: ${reviewTags.value.join(', ')}` : ''
    await createProductReview(productId, {
      rating: reviewRating.value,
      comment: `${reviewText.value.trim()}${note}`,
    })

    reviewSubmitted.value = true
    window.dispatchEvent(new CustomEvent('riasku:review-created', {
      detail: { productId: String(productId) },
    }))
  } catch (error) {
    reviewError.value = error.message || 'Gagal mengirim ulasan.'
  } finally {
    reviewSubmitting.value = false
  }
}
</script>

<template>
  <Teleport to="body">
    <Transition name="modal-fade">
      <div v-if="modal" class="modal-backdrop" @click.self="close">
        <section class="modal-dialog" :class="`modal-${modal.type}`" role="dialog" aria-modal="true" aria-labelledby="global-modal-title">
          <button class="modal-close" type="button" aria-label="Tutup modal" @click="close">
            <AppIcon name="x" :size="20" />
          </button>

          <template v-if="modal.type === 'ai'">
            <div class="modal-heading ai-modal-heading">
              <div class="assistant-avatar" aria-hidden="true">
                <AppIcon name="sparkles" :size="20" />
              </div>
              <div>
                <h2 id="global-modal-title">Asisten Cerdas RiasKu</h2>
                <p><span class="online-dot"></span> AI Beauty Advisor · Katalog &amp; Dikte Suara</p>
              </div>
            </div>
            <AiChatPanel
              mode="modal"
              :context-product-id="modal.payload?.productId || null"
              :initial-prompt="modal.payload?.initialPrompt || ''"
            />
          </template>

          <template v-else-if="modal.type === 'login' || modal.type === 'register'">
            <div class="auth-modal-brand">RiasKu<span>.</span></div>
            <h2 id="global-modal-title" class="modal-title">{{ authMode === 'login' ? 'Masuk ke akun Anda' : 'Buat Akun RiasKu' }}</h2>
            <p class="modal-description">{{ authMode === 'login' ? 'Masuk untuk melihat pesanan dan menyimpan keranjang belanja.' : 'Daftar untuk menikmati pengalaman belanja dan layanan RiasKu.' }}</p>
            <form class="auth-modal-form" method="post" @submit.prevent="submitAuth">
              <div v-if="authMode === 'register'" class="modal-field">
                <label for="modal-auth-username">Username</label>
                <input
                  id="modal-auth-username"
                  v-model.trim="authForm.username"
                  name="username"
                  class="form-control"
                  autocomplete="username"
                  autocorrect="off"
                  autocapitalize="none"
                  spellcheck="false"
                  minlength="2"
                  maxlength="80"
                  placeholder="Nama pengguna"
                  required
                />
              </div>

              <div class="modal-field">
                <label for="modal-auth-email">Email</label>
                <input
                  id="modal-auth-email"
                  v-model.trim="authForm.email"
                  name="email"
                  class="form-control"
                  type="email"
                  inputmode="email"
                  autocomplete="email"
                  autocorrect="off"
                  autocapitalize="none"
                  spellcheck="false"
                  placeholder="nama@email.com"
                  required
                />
              </div>

              <div class="modal-field">
                <label for="modal-auth-password">Kata sandi</label>
                <input
                  id="modal-auth-password"
                  v-model="authForm.password"
                  name="password"
                  class="form-control"
                  type="password"
                  :autocomplete="authMode === 'login' ? 'current-password' : 'new-password'"
                  minlength="8"
                  placeholder="Minimal 8 karakter"
                  required
                />
              </div>

              <div v-if="authMode === 'register'" class="modal-field">
                <label for="modal-auth-password-confirm">Konfirmasi kata sandi</label>
                <input
                  id="modal-auth-password-confirm"
                  v-model="authForm.password_confirmation"
                  name="password_confirmation"
                  class="form-control"
                  type="password"
                  autocomplete="new-password"
                  minlength="8"
                  placeholder="Ulangi kata sandi"
                  required
                />
              </div>

              <p v-if="authError" class="form-error" role="alert">{{ authError }}</p>
              <p v-if="authNotice" class="form-notice notice-success" role="status">{{ authNotice }}</p>
              <button class="button button-primary modal-submit-btn" type="submit" :disabled="authLoading">
                {{ authLoading ? 'Memproses…' : authMode === 'login' ? 'Masuk' : 'Daftar Sekarang' }}
              </button>
            </form>
            <p class="auth-switch">
              {{ authMode === 'login' ? 'Belum punya akun?' : 'Sudah punya akun?' }}
              <button type="button" class="text-button" @click="openAuth(authMode === 'login' ? 'register' : 'login')">
                {{ authMode === 'login' ? 'Daftar sekarang' : 'Masuk' }}
              </button>
            </p>
          </template>

          <template v-else-if="modal.type === 'review'">
            <h2 id="global-modal-title" class="modal-title">Tulis Ulasan Produk</h2>
            <p class="modal-description">Ulasan jujur Anda membantu pembeli lain memilih produk yang tepat.</p>

            <div class="review-product-line">
              <div class="review-product-art">
                <ProductImage
                  :src="modal.payload.product?.image_url || modal.payload.product?.image || ''"
                  :alt="modal.payload.product?.name || 'Produk RiasKu'"
                  :fallback-art="modal.payload.product?.art || 'cushion'"
                  width="56"
                  height="56"
                />
              </div>
              <div>
                <strong>{{ modal.payload.product?.name || 'Produk RiasKu' }}</strong>
                <small>RiasKu Official Store · Surabaya</small>
              </div>
            </div>

            <template v-if="!reviewSubmitted">
              <div class="review-rating-picker" aria-label="Pilih rating">
                <button
                  v-for="star in 5"
                  :key="star"
                  type="button"
                  class="review-star-btn"
                  :class="{ selected: star <= reviewRating }"
                  :aria-label="`${star} bintang`"
                  @click="reviewRating = star"
                >
                  <AppIcon name="star" :size="24" :filled="star <= reviewRating" />
                </button>
              </div>
              <p class="rating-caption">{{ ['', 'Kurang Puas', 'Cukup Puas', 'Baik', 'Sangat Baik', 'Sangat Puas (Bintang 5)'][reviewRating] }}</p>

              <div class="review-tags">
                <span class="tags-label">Poin yang paling berkesan:</span>
                <div class="tags-wrap">
                  <button
                    v-for="tag in ['Tahan Seharian', 'Tekstur Ringan', 'Shade Sesuai Kulit', 'Cocok untuk Kulit Sensitif', 'Packaging Rapi']"
                    :key="tag"
                    type="button"
                    class="filter-pill tag-chip"
                    :class="{ active: reviewTags.includes(tag) }"
                    @click="toggleReviewTag(tag)"
                  >
                    {{ tag }}
                  </button>
                </div>
              </div>

              <div class="modal-field">
                <label for="modal-review-text">Ceritakan pengalaman Anda</label>
                <textarea
                  id="modal-review-text"
                  v-model="reviewText"
                  class="form-control"
                  rows="4"
                  maxlength="500"
                  placeholder="Bagaimana produk ini saat digunakan?"
                ></textarea>
              </div>
              <div class="review-count tabular-nums">{{ reviewText.length }}/500 karakter</div>
              <p v-if="reviewError" class="form-error" role="alert">{{ reviewError }}</p>
              <div class="modal-actions">
                <button type="button" class="button button-outline" @click="close">Batal</button>
                <button
                  type="button"
                  class="button button-primary"
                  :disabled="!reviewText.trim() || reviewSubmitting"
                  @click="submitReview"
                >
                  {{ reviewSubmitting ? 'Mengirim…' : 'Kirim Ulasan' }}
                </button>
              </div>
            </template>

            <div v-else class="review-success">
              <div class="review-success-icon" aria-hidden="true">
                <AppIcon name="check" :size="26" />
              </div>
              <strong>Terima kasih atas ulasan Anda!</strong>
              <p>Ulasan Anda berhasil disimpan dan tampil di halaman produk.</p>
              <button class="button button-primary" type="button" @click="close">Selesai</button>
            </div>
          </template>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.ai-modal-heading {
  display: flex;
  align-items: center;
  gap: var(--s-3);
  padding-right: var(--s-10);
  margin-bottom: var(--s-3);
}

.assistant-avatar {
  width: 42px;
  height: 42px;
  border-radius: var(--r-pill);
  background: var(--c-primary-soft);
  color: var(--c-primary);
  display: grid;
  place-items: center;
  flex: 0 0 auto;
}

.ai-modal-heading h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: var(--fs-20);
  color: var(--c-text);
}

.ai-modal-heading p {
  margin: 2px 0 0;
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: var(--fs-13);
  color: var(--c-text-2);
}

.auth-modal-brand {
  font-family: var(--font-display);
  font-size: var(--fs-24);
  font-weight: 700;
  color: var(--c-text);
  margin-bottom: var(--s-2);
}

.auth-modal-brand span {
  color: var(--c-primary);
}

.auth-modal-form {
  display: flex;
  flex-direction: column;
  gap: var(--s-3);
}

.modal-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.modal-field label {
  font-size: var(--fs-14);
  font-weight: 600;
  color: var(--c-text);
}

.modal-submit-btn {
  width: 100%;
  margin-top: var(--s-1);
}

.auth-switch {
  margin: var(--s-4) 0 0;
  text-align: center;
  font-size: var(--fs-14);
  color: var(--c-text-2);
}

.review-product-line {
  display: flex;
  align-items: center;
  gap: var(--s-3);
  padding: var(--s-3);
  margin-bottom: var(--s-4);
  border-radius: var(--r-md);
  background: var(--c-surface-2);
  border: 1px solid var(--c-border);
}

.review-product-art {
  width: 56px;
  height: 56px;
  border-radius: var(--r-sm);
  overflow: hidden;
  flex: 0 0 auto;
}

.review-product-line strong {
  display: block;
  font-size: var(--fs-16);
  color: var(--c-text);
}

.review-product-line small {
  display: block;
  font-size: var(--fs-13);
  color: var(--c-text-2);
}

.review-rating-picker {
  display: flex;
  align-items: center;
  gap: var(--s-1);
}

.review-star-btn {
  width: var(--tap);
  height: var(--tap);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: var(--r-sm);
  background: transparent;
  color: var(--c-border);
}

.review-star-btn.selected {
  color: #c9811b;
}

.rating-caption {
  margin: 4px 0 var(--s-3);
  font-size: var(--fs-14);
  font-weight: 600;
  color: var(--c-text-2);
}

.review-tags {
  display: flex;
  flex-direction: column;
  gap: var(--s-2);
  margin-bottom: var(--s-4);
}

.tags-label {
  font-size: var(--fs-14);
  font-weight: 600;
  color: var(--c-text);
}

.tags-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s-2);
}

.tag-chip {
  font-size: var(--fs-13);
}

.review-count {
  margin: var(--s-1) 0 var(--s-3);
  text-align: right;
  font-size: var(--fs-13);
  color: var(--c-text-2);
}

.modal-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: var(--s-2);
}

.review-success {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: var(--s-3);
  padding: var(--s-4) 0;
}

.review-success-icon {
  width: 56px;
  height: 56px;
  border-radius: var(--r-pill);
  background: var(--c-success-soft);
  color: var(--c-success);
  display: grid;
  place-items: center;
}

.review-success p {
  margin: 0;
  font-size: var(--fs-14);
  color: var(--c-text-2);
}
</style>
