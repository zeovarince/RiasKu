<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import { useCartStore } from '@/stores/cart'
import { useUiStore } from '@/stores/ui'
import { useAuthStore } from '@/stores/auth'
import { logout } from '@/services/authService'

const cart = useCartStore()
const ui = useUiStore()
const auth = useAuthStore()
const route = useRoute()
const router = useRouter()

const searchQuery = ref('')
const cartCount = computed(() => cart.totalItems)

const isDropdownOpen = ref(false)
const showProfileModal = ref(false)
const dropdownRef = ref(null)

// Hide-on-scroll-down / show-on-scroll-up khusus HP (< 1024px) + overlay transparan di atas Hero Beranda
const isHeaderHidden = ref(false)
const isScrolled = ref(false)
let lastScrollY = 0

const isHeroOverlay = computed(() => route.name === 'home' && !isScrolled.value)

const isCustomer = computed(() => auth.isAuthenticated && auth.user?.account_type === 'pelanggan')
const isAdmin = computed(() => auth.isAuthenticated && auth.user?.account_type === 'admin')
const userDisplayName = computed(() => {
  return auth.user?.username || auth.user?.name || auth.user?.email?.split('@')[0] || 'Pelanggan'
})
const userInitial = computed(() => (userDisplayName.value || 'U').charAt(0).toUpperCase())

function submitSearch() {
  const query = searchQuery.value.trim()
  if (query) {
    router.push({ name: 'products', query: { q: query } })
  }
}

function toggleDropdown() {
  isDropdownOpen.value = !isDropdownOpen.value
}

function closeDropdown() {
  isDropdownOpen.value = false
}

function openProfileModal() {
  closeDropdown()
  showProfileModal.value = true
}

function handleOutsideClick(event) {
  if (dropdownRef.value && !dropdownRef.value.contains(event.target)) {
    closeDropdown()
  }
}

function handleEscapeKey(event) {
  if (event.key === 'Escape') {
    closeDropdown()
    showProfileModal.value = false
  }
}

function handleWindowScroll() {
  if (typeof window === 'undefined') return
  const currentY = window.scrollY || 0
  isScrolled.value = currentY > 24
  if (window.innerWidth >= 1024 || ui.searchOverlayOpen || ui.accountSheetOpen) {
    isHeaderHidden.value = false
    lastScrollY = currentY
    return
  }
  if (currentY <= 56) {
    isHeaderHidden.value = false
  } else if (currentY - lastScrollY > 10) {
    isHeaderHidden.value = true
  } else if (lastScrollY - currentY > 10) {
    isHeaderHidden.value = false
  }
  lastScrollY = currentY
}

async function signOut() {
  closeDropdown()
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

onMounted(() => {
  lastScrollY = typeof window !== 'undefined' ? window.scrollY : 0
  isScrolled.value = lastScrollY > 24
  document.addEventListener('click', handleOutsideClick)
  window.addEventListener('keydown', handleEscapeKey)
  window.addEventListener('scroll', handleWindowScroll, { passive: true })
})

onBeforeUnmount(() => {
  document.removeEventListener('click', handleOutsideClick)
  window.removeEventListener('keydown', handleEscapeKey)
  window.removeEventListener('scroll', handleWindowScroll)
})
</script>

<template>
  <a href="#main-content" class="skip-link">Lewati ke konten utama</a>

  <header
    class="site-header"
    :class="{ 'is-hidden-mobile': isHeaderHidden, 'is-hero-overlay': isHeroOverlay }"
  >
    <div class="site-header-inner">
      <RouterLink to="/" class="brand" aria-label="RiasKu beranda">
        <picture class="brand-logo" aria-hidden="true">
          <source srcset="/images/riasku-logo.webp" type="image/webp" />
          <img src="/images/riasku-logo.png" alt="" width="32" height="32" decoding="async" />
        </picture>
        <span class="brand-wordmark">RiasKu<span class="brand-dot">.</span></span>
      </RouterLink>

      <!-- Navigasi utama desktop -->
      <nav class="main-nav" aria-label="Navigasi utama">
        <RouterLink to="/products" active-class="is-active">Katalog</RouterLink>
        <RouterLink to="/consultation" active-class="is-active">Konsultasi</RouterLink>
        <RouterLink to="/orders/track" active-class="is-active">Cek Pesanan</RouterLink>
        <RouterLink v-if="isCustomer" to="/checkout" active-class="is-active">Checkout &amp; COD</RouterLink>
      </nav>

      <!-- Aksi kanan -->
      <div class="header-actions">
        <!-- Pencarian desktop -->
        <form class="header-search" @submit.prevent="submitSearch">
          <AppIcon name="search" :size="18" class="search-icon" />
          <input
            v-model="searchQuery"
            type="search"
            placeholder="Cari produk rias…"
            aria-label="Cari produk"
          />
        </form>

        <!-- Tombol cari HP -> buka overlay layar penuh -->
        <button
          type="button"
          class="header-icon-btn mobile-search-btn"
          aria-label="Cari produk"
          @click="ui.openSearchOverlay()"
        >
          <AppIcon name="search" :size="20" />
        </button>

        <!-- Tanya AI desktop -->
        <button
          class="button button-soft button-ai"
          type="button"
          @click="ui.openModal('ai')"
        >
          <AppIcon name="sparkles" :size="17" />
          <span>Tanya AI</span>
        </button>

        <!-- Keranjang -->
        <RouterLink to="/cart" class="header-icon-btn cart-link" aria-label="Keranjang belanja">
          <AppIcon name="cart" :size="20" />
          <span v-if="cartCount" class="cart-count tabular-nums">{{ cartCount }}</span>
        </RouterLink>

        <!-- Pasang Aplikasi PWA desktop (bila browser mendukung prompt) -->
        <button
          v-if="ui.canPromptInstall"
          type="button"
          class="button button-outline button-install-desktop"
          @click="ui.triggerInstall()"
        >
          <AppIcon name="smartphone" :size="16" />
          <span>Pasang Aplikasi</span>
        </button>

        <!-- Dropdown Profil Pelanggan (Desktop) -->
        <div v-if="isCustomer" ref="dropdownRef" class="profile-dropdown-wrapper desktop-only-control">
          <button
            class="profile-trigger-btn"
            type="button"
            :class="{ active: isDropdownOpen }"
            aria-haspopup="true"
            :aria-expanded="isDropdownOpen"
            @click="toggleDropdown"
          >
            <div class="user-avatar-circle">
              <img v-if="auth.user?.avatar_url" :src="auth.user.avatar_url" alt="" class="avatar-photo" />
              <span v-else>{{ userInitial }}</span>
            </div>
            <span class="user-display-name">{{ userDisplayName }}</span>
            <AppIcon name="chevron-down" :size="16" class="chevron-icon" :class="{ rotated: isDropdownOpen }" />
          </button>

          <div v-if="isDropdownOpen" class="profile-dropdown-menu">
            <div class="dropdown-user-header">
              <div class="dropdown-avatar">
                <img v-if="auth.user?.avatar_url" :src="auth.user.avatar_url" alt="" />
                <span v-else>{{ userInitial }}</span>
              </div>
              <div class="dropdown-user-meta">
                <strong class="user-name-title">{{ userDisplayName }}</strong>
                <small class="user-email-subtitle">{{ auth.user?.email || 'Akun Pelanggan' }}</small>
              </div>
            </div>

            <div class="dropdown-divider"></div>

            <button class="dropdown-action-btn" type="button" @click="openProfileModal">
              <AppIcon name="user" :size="17" />
              <span>Lihat Profil</span>
            </button>

            <RouterLink to="/orders/track" class="dropdown-action-btn" @click="closeDropdown">
              <AppIcon name="receipt" :size="17" />
              <span>Cek Status Pesanan</span>
            </RouterLink>

            <RouterLink to="/cart" class="dropdown-action-btn" @click="closeDropdown">
              <AppIcon name="cart" :size="17" />
              <span>Keranjang Belanja ({{ cartCount }})</span>
            </RouterLink>

            <button
              v-if="ui.canPromptInstall"
              class="dropdown-action-btn"
              type="button"
              @click="closeDropdown(); ui.triggerInstall()"
            >
              <AppIcon name="smartphone" :size="17" />
              <span>Pasang Aplikasi</span>
            </button>

            <div class="dropdown-divider"></div>

            <button class="dropdown-action-btn logout-action" type="button" @click="signOut">
              <AppIcon name="logout" :size="17" />
              <span>Keluar</span>
            </button>
          </div>
        </div>

        <RouterLink
          v-else-if="isAdmin"
          class="button button-primary desktop-only-control"
          to="/admin/dashboard"
        >
          Dashboard Admin
        </RouterLink>
        <RouterLink
          v-else
          class="button button-primary desktop-only-control"
          to="/auth/login"
        >
          Masuk
        </RouterLink>
      </div>
    </div>
  </header>

  <!-- Modal Profil Pelanggan -->
  <Teleport to="body">
    <Transition name="modal-fade">
      <div v-if="showProfileModal" class="modal-backdrop" @click.self="showProfileModal = false">
        <section class="modal-dialog profile-modal-card" role="dialog" aria-modal="true" aria-labelledby="customer-profile-title">
          <button class="modal-close" type="button" aria-label="Tutup modal" @click="showProfileModal = false">
            <AppIcon name="x" :size="20" />
          </button>

          <h2 id="customer-profile-title" class="modal-title">Profil Pelanggan</h2>
          <p class="modal-description">Informasi akun terdaftar pada RiasKu Surabaya.</p>

          <div class="profile-avatar-banner">
            <div class="profile-avatar-big">
              <img v-if="auth.user?.avatar_url" :src="auth.user.avatar_url" alt="Foto profil" />
              <span v-else>{{ userInitial }}</span>
            </div>
            <div class="avatar-banner-text">
              <h3>{{ userDisplayName }}</h3>
              <span class="stock-pill pill-info">Pelanggan Resmi</span>
            </div>
          </div>

          <div class="profile-details-list">
            <div class="detail-row">
              <span class="detail-label">Nama / Username</span>
              <strong class="detail-val">{{ auth.user?.username || auth.user?.name || '-' }}</strong>
            </div>
            <div class="detail-row">
              <span class="detail-label">Alamat Email</span>
              <strong class="detail-val">{{ auth.user?.email || '-' }}</strong>
            </div>
            <div class="detail-row">
              <span class="detail-label">Status Akun</span>
              <span class="stock-pill pill-ready">
                <AppIcon name="check" :size="13" />
                <span>Aktif &amp; Terverifikasi</span>
              </span>
            </div>
            <div class="detail-row">
              <span class="detail-label">Wilayah Layanan</span>
              <span class="detail-val">Kota Surabaya &amp; Seluruh Indonesia</span>
            </div>
          </div>

          <footer class="profile-modal-footer">
            <RouterLink to="/orders/track" class="button button-outline" @click="showProfileModal = false">
              Cek Pesanan Saya
            </RouterLink>
            <button class="button button-primary" type="button" @click="showProfileModal = false">
              Tutup
            </button>
          </footer>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.site-header {
  position: sticky;
  top: 0;
  z-index: 100;
  background: rgb(255 250 248 / 0.96);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  box-shadow: inset 0 -1px 0 var(--c-border);
  transition: transform var(--dur-2) var(--ease), background-color 240ms var(--ease), box-shadow 240ms var(--ease);
}

.site-header.is-hero-overlay {
  background: linear-gradient(
    180deg,
    rgb(255 250 248 / 0.78) 0%,
    rgb(255 250 248 / 0.42) 72%,
    rgb(255 250 248 / 0) 100%
  );
  backdrop-filter: blur(6px) saturate(1.08);
  -webkit-backdrop-filter: blur(6px) saturate(1.08);
  box-shadow: none;
}

.site-header.is-hero-overlay .header-search,
.site-header.is-hero-overlay .header-icon-btn {
  background: rgb(255 250 248 / 0.88);
  border-color: rgb(63 38 48 / 0.14);
}

.site-header.is-hero-overlay .main-nav a {
  color: var(--c-text);
  text-shadow: 0 1px 10px rgb(255 250 248 / 0.85);
}

.site-header.is-hero-overlay .main-nav a:hover,
.site-header.is-hero-overlay .main-nav a.is-active {
  color: var(--c-primary);
}

.site-header.is-hidden-mobile {
  transform: translateY(-100%);
}

.site-header-inner {
  max-width: var(--container);
  height: var(--header-h);
  margin: 0 auto;
  padding: 0 var(--gutter);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--s-3);
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  color: var(--c-text);
  font-family: var(--font-display);
  font-size: 1.45rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 1;
  white-space: nowrap;
}

.brand-logo {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  overflow: hidden;
  flex-shrink: 0;
  box-shadow: var(--shadow-1);
}

.brand-logo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.brand-wordmark {
  display: inline-flex;
  align-items: baseline;
}

.brand-dot {
  color: var(--c-primary);
}

@media (min-width: 1024px) {
  .brand {
    font-size: 1.5rem;
  }

  .brand-logo {
    width: 32px;
    height: 32px;
  }
}

.main-nav {
  display: none;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: var(--s-2);
}

.header-search {
  display: none;
}

.button-ai,
.button-install-desktop,
.desktop-only-control {
  display: none;
}

.header-icon-btn {
  position: relative;
  width: var(--tap);
  height: var(--tap);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--c-border);
  border-radius: var(--r-pill);
  background: var(--c-surface);
  color: var(--c-text);
  transition: background-color var(--dur-1) var(--ease), border-color var(--dur-1) var(--ease);
}

.header-icon-btn:hover {
  background: var(--c-surface-2);
  border-color: var(--c-primary);
  color: var(--c-primary);
}

.cart-count {
  position: absolute;
  top: -4px;
  right: -4px;
  min-width: 20px;
  height: 20px;
  padding: 0 5px;
  display: grid;
  place-items: center;
  border-radius: var(--r-pill);
  background: var(--c-primary);
  color: var(--c-on-primary);
  font-size: var(--fs-12);
  font-weight: 700;
  line-height: 1;
}

/* Desktop bar (>= 1024px) */
@media (min-width: 1024px) {
  .site-header.is-hidden-mobile {
    transform: none;
  }

  .mobile-search-btn {
    display: none;
  }

  .main-nav {
    display: flex;
    align-items: center;
    gap: var(--s-6);
    white-space: nowrap;
  }

  .main-nav a {
    min-height: var(--tap);
    display: inline-flex;
    align-items: center;
    color: var(--c-text);
    font-size: var(--fs-14);
    font-weight: 600;
    border-bottom: 2px solid transparent;
    transition: color var(--dur-1) var(--ease), border-color var(--dur-1) var(--ease);
  }

  .main-nav a:hover,
  .main-nav a.is-active {
    color: var(--c-primary);
    border-bottom-color: var(--c-primary);
  }

  .header-search {
    width: 210px;
    height: var(--tap);
    display: flex;
    align-items: center;
    gap: var(--s-2);
    padding: 0 var(--s-3);
    border: 1px solid var(--c-border);
    border-radius: var(--r-pill);
    background: var(--c-surface);
  }

  .header-search:focus-within {
    border-color: var(--c-primary);
    box-shadow: 0 0 0 3px rgb(156 74 99 / 0.14);
  }

  .search-icon {
    color: var(--c-primary);
    flex: 0 0 auto;
  }

  .header-search input {
    width: 100%;
    min-width: 0;
    border: 0;
    outline: none;
    background: transparent;
    font-size: var(--fs-14);
    color: var(--c-text);
  }

  .header-search input::placeholder {
    color: var(--c-text-3);
  }

  .button-ai,
  .button-install-desktop,
  .desktop-only-control {
    display: inline-flex;
  }

  .profile-dropdown-wrapper.desktop-only-control {
    display: inline-block;
  }
}

/* Profile Dropdown */
.profile-dropdown-wrapper {
  position: relative;
}

.profile-trigger-btn {
  min-height: var(--tap);
  display: inline-flex;
  align-items: center;
  gap: var(--s-2);
  padding: 4px var(--s-3) 4px 6px;
  border: 1px solid var(--c-border);
  border-radius: var(--r-pill);
  background: var(--c-surface);
  color: var(--c-text);
  transition: background-color var(--dur-1) var(--ease), border-color var(--dur-1) var(--ease);
}

.profile-trigger-btn:hover,
.profile-trigger-btn.active {
  background: var(--c-surface-2);
  border-color: var(--c-primary);
}

.user-avatar-circle {
  width: 30px;
  height: 30px;
  border-radius: var(--r-pill);
  background: var(--c-primary);
  color: var(--c-on-primary);
  display: grid;
  place-items: center;
  font-size: var(--fs-13);
  font-weight: 700;
  overflow: hidden;
  flex: 0 0 auto;
}

.avatar-photo {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.user-display-name {
  font-size: var(--fs-14);
  font-weight: 600;
  color: var(--c-text);
  max-width: 120px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.chevron-icon {
  color: var(--c-primary);
  transition: transform var(--dur-1) var(--ease);
}

.chevron-icon.rotated {
  transform: rotate(180deg);
}

.profile-dropdown-menu {
  position: absolute;
  top: calc(100% + var(--s-2));
  right: 0;
  width: 256px;
  padding: var(--s-2);
  border: 1px solid var(--c-border);
  border-radius: var(--r-md);
  background: var(--c-surface);
  box-shadow: var(--shadow-2);
  z-index: 1000;
}

.dropdown-user-header {
  display: flex;
  align-items: center;
  gap: var(--s-3);
  padding: var(--s-2) var(--s-3);
}

.dropdown-avatar {
  width: 38px;
  height: 38px;
  border-radius: var(--r-pill);
  background: var(--c-primary);
  color: var(--c-on-primary);
  display: grid;
  place-items: center;
  font-size: var(--fs-14);
  font-weight: 700;
  overflow: hidden;
  flex: 0 0 auto;
}

.dropdown-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.dropdown-user-meta {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.user-name-title {
  font-size: var(--fs-14);
  color: var(--c-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.user-email-subtitle {
  font-size: var(--fs-12);
  color: var(--c-text-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dropdown-divider {
  height: 1px;
  margin: var(--s-1) 0;
  background: var(--c-border);
}

.dropdown-action-btn {
  width: 100%;
  min-height: var(--tap);
  padding: var(--s-2) var(--s-3);
  display: flex;
  align-items: center;
  gap: var(--s-3);
  border: 0;
  border-radius: var(--r-sm);
  background: transparent;
  color: var(--c-text);
  font-size: var(--fs-14);
  font-weight: 600;
  text-align: left;
  transition: background-color var(--dur-1) var(--ease), color var(--dur-1) var(--ease);
}

.dropdown-action-btn:hover {
  background: var(--c-surface-2);
  color: var(--c-primary);
}

.logout-action {
  color: var(--c-danger);
}

.logout-action:hover {
  background: var(--c-danger-soft);
  color: var(--c-danger);
}

/* Profile modal */
.profile-avatar-banner {
  display: flex;
  align-items: center;
  gap: var(--s-3);
  padding: var(--s-4);
  margin-bottom: var(--s-4);
  border: 1px solid var(--c-border);
  border-radius: var(--r-md);
  background: var(--c-surface-2);
}

.profile-avatar-big {
  width: 56px;
  height: 56px;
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

.profile-avatar-big img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.avatar-banner-text h3 {
  margin: 0 0 4px;
  font-size: var(--fs-18);
  color: var(--c-text);
}

.profile-details-list {
  display: flex;
  flex-direction: column;
  gap: var(--s-3);
}

.detail-row {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: var(--s-2);
  padding-bottom: var(--s-3);
  border-bottom: 1px solid var(--c-border);
  font-size: var(--fs-14);
}

.detail-row:last-child {
  border-bottom: 0;
  padding-bottom: 0;
}

.detail-label {
  color: var(--c-text-2);
}

.detail-val {
  color: var(--c-text);
}

.profile-modal-footer {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: var(--s-3);
  margin-top: var(--s-5);
  padding-top: var(--s-4);
  border-top: 1px solid var(--c-border);
}
</style>
