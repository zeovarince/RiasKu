<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import AppBottomSheet from '@/components/AppBottomSheet.vue'
import AppIcon from '@/components/AppIcon.vue'
import { useUiStore } from '@/stores/ui'
import { useAuthStore } from '@/stores/auth'
import { useCartStore } from '@/stores/cart'
import { logout } from '@/services/authService'

const ui = useUiStore()
const auth = useAuthStore()
const cart = useCartStore()
const router = useRouter()

const isCustomer = computed(() => auth.isAuthenticated && auth.user?.account_type === 'pelanggan')
const isAdmin = computed(() => auth.isAuthenticated && auth.user?.account_type === 'admin')

const userDisplayName = computed(() => {
  return auth.user?.username || auth.user?.name || auth.user?.email?.split('@')[0] || 'Pelanggan'
})

const userInitial = computed(() => userDisplayName.value.charAt(0).toUpperCase())

function navigate(path) {
  ui.closeAccountSheet()
  router.push(path)
}

async function handleInstall() {
  await ui.triggerInstall()
}

async function signOut() {
  ui.closeAccountSheet()
  try {
    await logout()
  } catch {
    // Tetap bersihkan sesi lokal bila server tidak terjangkau
  } finally {
    cart.resetCart()
    auth.clearSession()
    await router.push('/')
  }
}
</script>

<template>
  <AppBottomSheet
    :open="ui.accountSheetOpen"
    title="Akun Saya"
    @close="ui.closeAccountSheet()"
  >
    <div class="account-sheet">
      <!-- Profil terautentikasi -->
      <div v-if="isCustomer || isAdmin" class="account-card">
        <div class="account-avatar">
          <img v-if="auth.user?.avatar_url" :src="auth.user.avatar_url" alt="Foto profil" />
          <span v-else>{{ userInitial }}</span>
        </div>
        <div class="account-meta">
          <strong>{{ userDisplayName }}</strong>
          <span>{{ auth.user?.email || (isAdmin ? 'Administrator RiasKu' : 'Pelanggan RiasKu') }}</span>
          <span class="stock-pill pill-ready">
            <AppIcon name="check" :size="13" />
            <span>{{ isAdmin ? 'Admin Aktif' : 'Akun Terverifikasi' }}</span>
          </span>
        </div>
      </div>

      <!-- Tamu belum login -->
      <div v-else class="account-guest-box">
        <p>Masuk atau daftar untuk checkout lebih cepat, COD Surabaya, dan lacak pesanan Anda.</p>
        <div class="account-guest-actions">
          <button type="button" class="button button-primary" @click="navigate('/auth/login')">
            Masuk
          </button>
          <button type="button" class="button button-outline" @click="navigate('/auth/register')">
            Daftar Akun
          </button>
        </div>
      </div>

      <!-- Menu cepat -->
      <nav class="account-menu" aria-label="Menu akun">
        <button v-if="isAdmin" type="button" class="account-menu-item" @click="navigate('/admin/dashboard')">
          <AppIcon name="dashboard" :size="20" />
          <span>Buka Dashboard Admin</span>
          <AppIcon name="chevron-right" :size="18" class="item-chevron" />
        </button>

        <button type="button" class="account-menu-item" @click="navigate('/orders/track')">
          <AppIcon name="receipt" :size="20" />
          <span>Cek Status &amp; Resi Pesanan</span>
          <AppIcon name="chevron-right" :size="18" class="item-chevron" />
        </button>

        <button type="button" class="account-menu-item" @click="navigate('/cart')">
          <AppIcon name="cart" :size="20" />
          <span>Keranjang Belanja ({{ cart.totalItems }})</span>
          <AppIcon name="chevron-right" :size="18" class="item-chevron" />
        </button>

        <button type="button" class="account-menu-item" @click="navigate('/consultation')">
          <AppIcon name="calendar" :size="20" />
          <span>Konsultasi &amp; Booking Rias</span>
          <AppIcon name="chevron-right" :size="18" class="item-chevron" />
        </button>
      </nav>

      <!-- Tombol Pasang Aplikasi PWA (§5) -->
      <div v-if="ui.canPromptInstall" class="pwa-install-box">
        <div class="pwa-install-copy">
          <strong>Pasang Aplikasi RiasKu</strong>
          <span>Akses lebih cepat dari layar utama HP tanpa membuka browser.</span>
        </div>
        <button type="button" class="button button-primary" @click="handleInstall">
          <AppIcon name="smartphone" :size="18" />
          <span>Pasang Aplikasi</span>
        </button>
      </div>

      <div v-else-if="ui.isIosDevice && !ui.isPwaInstalled" class="pwa-ios-box">
        <AppIcon name="share" :size="20" />
        <p>
          Untuk memasang RiasKu di iPhone/iPad: ketuk tombol <strong>Bagikan</strong> di Safari, lalu pilih <strong>Tambahkan ke Layar Utama</strong>.
        </p>
      </div>

      <button v-if="isCustomer || isAdmin" type="button" class="account-logout-btn" @click="signOut">
        <AppIcon name="logout" :size="18" />
        <span>Keluar dari Akun</span>
      </button>
    </div>
  </AppBottomSheet>
</template>

<style scoped>
.account-sheet {
  display: flex;
  flex-direction: column;
  gap: var(--s-4);
}

.account-card {
  display: flex;
  align-items: center;
  gap: var(--s-3);
  padding: var(--s-4);
  border-radius: var(--r-lg);
  background: var(--c-surface-2);
  border: 1px solid var(--c-border);
}

.account-avatar {
  width: 52px;
  height: 52px;
  border-radius: var(--r-pill);
  background: var(--c-primary);
  color: var(--c-on-primary);
  display: grid;
  place-items: center;
  font-size: var(--fs-20);
  font-weight: 700;
  overflow: hidden;
  flex: 0 0 auto;
}

.account-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.account-meta {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  min-width: 0;
}

.account-meta strong {
  font-size: var(--fs-16);
  color: var(--c-text);
}

.account-meta > span:not(.stock-pill) {
  font-size: var(--fs-13);
  color: var(--c-text-2);
  word-break: break-word;
}

.account-guest-box {
  padding: var(--s-4);
  border-radius: var(--r-lg);
  background: var(--c-surface-2);
  border: 1px solid var(--c-border);
}

.account-guest-box p {
  margin: 0 0 var(--s-3);
  font-size: var(--fs-14);
  color: var(--c-text-2);
}

.account-guest-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--s-2);
}

.account-menu {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--c-border);
  border-radius: var(--r-lg);
  overflow: hidden;
  background: var(--c-surface);
}

.account-menu-item {
  min-height: 48px;
  padding: var(--s-3) var(--s-4);
  display: flex;
  align-items: center;
  gap: var(--s-3);
  border: 0;
  border-bottom: 1px solid var(--c-border);
  background: var(--c-surface);
  color: var(--c-text);
  font-size: var(--fs-14);
  font-weight: 600;
  text-align: left;
}

.account-menu-item:last-child {
  border-bottom: 0;
}

.account-menu-item:hover {
  background: var(--c-surface-2);
  color: var(--c-primary);
}

.item-chevron {
  margin-left: auto;
  color: var(--c-text-3);
}

.pwa-install-box {
  display: flex;
  flex-direction: column;
  gap: var(--s-3);
  padding: var(--s-4);
  border-radius: var(--r-lg);
  background: var(--c-primary-soft);
}

.pwa-install-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.pwa-install-copy strong {
  font-size: var(--fs-14);
  color: var(--c-text);
}

.pwa-install-copy span {
  font-size: var(--fs-13);
  color: var(--c-text-2);
}

.pwa-ios-box {
  display: flex;
  align-items: flex-start;
  gap: var(--s-3);
  padding: var(--s-3) var(--s-4);
  border-radius: var(--r-md);
  background: var(--c-info-soft);
  color: var(--c-info);
  font-size: var(--fs-13);
  line-height: 1.5;
}

.pwa-ios-box p {
  margin: 0;
}

.account-logout-btn {
  min-height: var(--tap);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--s-2);
  padding: var(--s-2) var(--s-4);
  border: 1px solid #ebc3c8;
  border-radius: var(--r-pill);
  background: var(--c-danger-soft);
  color: var(--c-danger);
  font-size: var(--fs-14);
  font-weight: 700;
}
</style>

