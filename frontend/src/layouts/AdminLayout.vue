<script setup>
import { computed, ref, onMounted, onUnmounted } from 'vue'
import { useRoute } from 'vue-router'
import '@/assets/admin.css'
import AppIcon from '@/components/AppIcon.vue'
import AdminIcon from '@/components/admin/AdminIcon.vue'
import { useAuthStore } from '@/stores/auth'
import { logoutAdmin } from '@/services/adminAuthService'
import { adminService } from '@/services/adminService'

const route = useRoute()
const auth = useAuthStore()
const pendingOrdersCount = ref(0)

const items = computed(() => [
  { label: 'Dashboard', to: '/admin/dashboard', icon: 'dashboard' },
  { label: 'Produk', to: '/admin/products', icon: 'products' },
  { label: 'Kategori', to: '/admin/categories', icon: 'categories' },
  { label: 'Ulasan', to: '/admin/reviews', icon: 'reviews' },
  {
    label: 'Pesanan',
    to: '/admin/orders',
    icon: 'orders',
    badge: pendingOrdersCount.value > 0 ? String(pendingOrdersCount.value) : null,
  },
  { label: 'Barang masuk', to: '/admin/inventory/incoming', icon: 'inventory' },
  { label: 'Rekap Keuangan', to: '/admin/reports/monthly', icon: 'reports' },
  { label: 'Pengaturan toko', to: '/admin/settings', icon: 'settings' },
])
const section = computed(() => {
  const current = items.value.find((item) => route.path === item.to || route.path.startsWith(`${item.to}/`))
  return current?.label || 'Dashboard'
})

async function fetchPendingOrdersCount() {
  try {
    const res = await adminService.orders({ per_page: 1 })
    const count = res.data?.summary?.action_required_count ?? 0
    pendingOrdersCount.value = Number(count) || 0
  } catch {
    pendingOrdersCount.value = 0
  }
}

const isDropdownOpen = ref(false)
const showProfileModal = ref(false)
const dropdownRef = ref(null)

const userDisplayName = computed(() => {
  return auth.user?.name || auth.user?.username || 'Admin RiasKu'
})

const userInitial = computed(() => {
  const name = userDisplayName.value || 'A'
  return name.charAt(0).toUpperCase()
})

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

onMounted(() => {
  document.addEventListener('click', handleOutsideClick)
  window.addEventListener('riasku-orders-updated', fetchPendingOrdersCount)
  fetchPendingOrdersCount()
})

onUnmounted(() => {
  document.removeEventListener('click', handleOutsideClick)
  window.removeEventListener('riasku-orders-updated', fetchPendingOrdersCount)
})

async function signOut() {
  closeDropdown()
  try {
    await logoutAdmin()
  } catch {
    // Clear the local session even when the API is unreachable.
  } finally {
    auth.clearSession()
    window.location.assign('/admin/login')
  }
}
</script>

<template>
  <div class="admin-layout">
    <aside class="admin-sidebar" aria-label="Navigasi admin">
      <RouterLink class="admin-mark-link" to="/admin/dashboard" title="RiasKu Admin">
        <img :src="'/images/riasku-mark.png'" alt="Logo RiasKu" class="admin-mark" />
      </RouterLink>
      <div class="admin-sidebar-divider"></div>
      <nav class="admin-sidebar-nav">
        <RouterLink
          v-for="item in items"
          :key="item.to"
          :to="item.to"
          class="admin-sidebar-link"
          :class="{ 'is-active': route.path === item.to || route.path.startsWith(`${item.to}/`) }"
          :title="item.label"
          :aria-label="item.label"
        >
          <AdminIcon :name="item.icon" :size="20" />
          <span v-if="item.badge" class="admin-sidebar-badge">{{ item.badge }}</span>
          <span class="admin-sidebar-tooltip">{{ item.label }}</span>
        </RouterLink>
      </nav>
      <div class="admin-sidebar-spacer"></div>
      <RouterLink to="/" class="admin-sidebar-link admin-store-link" title="Lihat toko pelanggan">
        <AdminIcon name="store" :size="19" />
        <span class="admin-sidebar-tooltip">Lihat toko</span>
      </RouterLink>
      <button class="admin-profile admin-profile-button" type="button" title="Profil Admin" @click="openProfileModal">
        {{ userInitial }}
      </button>
    </aside>

    <div class="admin-main-column">
      <header class="admin-topbar">
        <div class="admin-breadcrumb"><span>Admin</span><b>/</b><strong>{{ section }}</strong></div>
        
        <div class="admin-topbar-actions">
          <div class="admin-status-indicator" title="Sistem Aktif & Terhubung">
            <span class="admin-online-dot"></span>
            <span class="admin-status-label">Online</span>
          </div>

          <!-- Dropdown Profil Admin (Sama seperti navbar user) -->
          <div ref="dropdownRef" class="profile-dropdown-wrapper">
            <button
              class="profile-trigger-btn"
              type="button"
              :class="{ active: isDropdownOpen }"
              aria-haspopup="true"
              :aria-expanded="isDropdownOpen"
              @click="toggleDropdown"
            >
              <div class="user-avatar-circle">
                <img v-if="auth.user?.avatar_url" :src="auth.user.avatar_url" alt="Avatar" class="avatar-photo" />
                <span v-else class="avatar-initial">{{ userInitial }}</span>
              </div>
              <span class="user-display-name">{{ userDisplayName }}</span>
              <AppIcon class="chevron-icon" :class="{ rotated: isDropdownOpen }" name="chevron-down" :size="16" />
            </button>

            <!-- Dropdown Menu -->
            <div v-if="isDropdownOpen" class="profile-dropdown-menu">
              <div class="dropdown-user-header">
                <div class="dropdown-avatar">
                  <img v-if="auth.user?.avatar_url" :src="auth.user.avatar_url" alt="Avatar" />
                  <span v-else>{{ userInitial }}</span>
                </div>
                <div class="dropdown-user-meta">
                  <strong class="user-name-title">{{ userDisplayName }}</strong>
                  <small class="user-email-subtitle">{{ auth.user?.email || 'admin@riasku.com' }}</small>
                </div>
              </div>

              <div class="dropdown-divider"></div>

              <button class="dropdown-action-btn" type="button" @click="openProfileModal">
                <AppIcon name="user" :size="16" />
                <span>Lihat Profil Admin</span>
              </button>

              <RouterLink to="/" class="dropdown-action-btn" @click="closeDropdown">
                <AppIcon name="store" :size="16" />
                <span>Lihat Toko Pelanggan</span>
              </RouterLink>

              <RouterLink to="/admin/settings" class="dropdown-action-btn" @click="closeDropdown">
                <AppIcon name="settings" :size="16" />
                <span>Pengaturan Toko</span>
              </RouterLink>

              <div class="dropdown-divider"></div>

              <button class="dropdown-action-btn logout-action" type="button" @click="signOut">
                <AppIcon name="logout" :size="16" />
                <span>Keluar (Logout)</span>
              </button>
            </div>
          </div>
        </div>
      </header>
      <main class="admin-content"><RouterView /></main>
    </div>

    <!-- Modal Dialog: Lihat Profil Admin -->
    <div v-if="showProfileModal" class="modal-backdrop" role="dialog" aria-modal="true" @click.self="showProfileModal = false">
      <div class="profile-modal-card">
        <header class="profile-modal-header">
          <div class="header-title-box">
            <span class="eyebrow-badge">INFORMASI AKUN</span>
            <h2>Profil Administrator RiasKu</h2>
          </div>
          <button class="modal-close-btn" type="button" aria-label="Tutup modal" @click="showProfileModal = false">
            <AppIcon name="x" :size="18" />
          </button>
        </header>

        <div class="profile-modal-body">
          <div class="profile-avatar-banner">
            <div class="profile-avatar-big">
              <img v-if="auth.user?.avatar_url" :src="auth.user.avatar_url" alt="Avatar" />
              <span v-else>{{ userInitial }}</span>
            </div>
            <div class="avatar-banner-text">
              <h3>{{ userDisplayName }}</h3>
              <span class="badge-role">Administrator Utama</span>
            </div>
          </div>

          <div class="profile-details-list">
            <div class="detail-row">
              <span class="detail-label">Nama Administrator</span>
              <strong class="detail-val">{{ auth.user?.name || auth.user?.username || 'Admin RiasKu' }}</strong>
            </div>
            <div class="detail-row">
              <span class="detail-label">Alamat Email</span>
              <strong class="detail-val">{{ auth.user?.email || 'admin@riasku.com' }}</strong>
            </div>
            <div class="detail-row">
              <span class="detail-label">Peran &amp; Hak Akses</span>
              <span class="badge-verified">Kelola Produk, Pesanan, Inventaris &amp; Laporan</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">Status Akun</span>
              <span class="badge-verified admin-badge tone-green"><AppIcon name="check" :size="14" /> Aktif &amp; Terverifikasi</span>
            </div>
          </div>
        </div>

        <footer class="profile-modal-footer">
          <RouterLink to="/admin/settings" class="modal-btn-secondary" @click="showProfileModal = false">
            Pengaturan Toko
          </RouterLink>
          <button class="modal-btn-primary" type="button" @click="showProfileModal = false">
            Tutup
          </button>
        </footer>
      </div>
    </div>
  </div>
</template>

<style scoped>
.admin-status-indicator {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: var(--r-pill);
  background: var(--c-success-soft);
  border: 1px solid color-mix(in srgb, var(--c-success) 25%, transparent);
}

.admin-status-label {
  display: none;
  font-size: var(--fs-12);
  font-weight: 600;
  color: var(--c-success);
}

.profile-dropdown-wrapper {
  position: relative;
  display: inline-block;
}

.profile-trigger-btn {
  display: inline-flex;
  align-items: center;
  gap: var(--s-2);
  min-height: var(--tap);
  background: var(--c-surface-2);
  border: 1px solid var(--c-border);
  padding: 4px 10px 4px 6px;
  border-radius: var(--r-pill);
  cursor: pointer;
  transition: background-color var(--dur-1) var(--ease), border-color var(--dur-1) var(--ease);
  font-family: inherit;
  color: var(--c-text);
}

.profile-trigger-btn:hover,
.profile-trigger-btn.active {
  background: var(--c-primary-soft);
  border-color: var(--c-primary);
}

.profile-trigger-btn:focus-visible,
.dropdown-action-btn:focus-visible,
.modal-close-btn:focus-visible,
.modal-btn-secondary:focus-visible,
.modal-btn-primary:focus-visible {
  outline: 2px solid var(--c-primary);
  outline-offset: 2px;
}

.user-avatar-circle {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: var(--c-primary);
  color: var(--c-on-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: var(--fs-12);
  overflow: hidden;
  flex-shrink: 0;
}

.avatar-photo {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.avatar-initial {
  line-height: 1;
}

.user-display-name {
  display: none;
  font-size: var(--fs-13);
  font-weight: 600;
  color: var(--c-text);
  max-width: 130px;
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
  top: calc(100% + 8px);
  right: 0;
  width: min(260px, calc(100vw - 24px));
  background: var(--c-surface);
  border: 1px solid var(--c-border);
  border-radius: var(--r-md);
  box-shadow: var(--shadow-2);
  padding: 6px;
  z-index: 1000;
  animation: fadeInDown var(--dur-1) var(--ease);
}

@keyframes fadeInDown {
  from {
    opacity: 0;
    transform: translateY(-6px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.dropdown-user-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: var(--s-2) var(--s-3);
}

.dropdown-avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: var(--c-primary);
  color: var(--c-on-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: var(--fs-14);
  flex-shrink: 0;
  overflow: hidden;
}

.dropdown-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.dropdown-user-meta {
  display: flex;
  flex-direction: column;
  overflow: hidden;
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
  background: var(--c-border);
  margin: 4px 0;
}

.dropdown-action-btn {
  width: 100%;
  min-height: var(--tap);
  display: flex;
  align-items: center;
  gap: 10px;
  padding: var(--s-2) var(--s-3);
  border-radius: var(--r-sm);
  border: none;
  background: transparent;
  color: var(--c-text);
  font-size: var(--fs-13);
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
  transition: background-color var(--dur-1) var(--ease), color var(--dur-1) var(--ease);
  font-family: inherit;
  box-sizing: border-box;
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

.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgb(63 38 48 / 0.55);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2000;
  padding: var(--s-4);
}

.profile-modal-card {
  background: var(--c-surface);
  border: 1px solid var(--c-border);
  border-radius: var(--r-lg);
  width: 100%;
  max-width: 440px;
  max-height: calc(100dvh - 32px);
  overflow-y: auto;
  box-shadow: var(--shadow-2);
}

.profile-modal-header {
  padding: var(--s-4) var(--s-5);
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: var(--s-3);
  border-bottom: 1px solid var(--c-border);
}

.header-title-box {
  display: flex;
  flex-direction: column;
}

.eyebrow-badge {
  font-size: var(--fs-12);
  font-weight: 700;
  letter-spacing: 0.05em;
  color: var(--c-primary);
  text-transform: uppercase;
}

.profile-modal-header h2 {
  font-family: var(--font-display);
  font-size: var(--fs-20);
  color: var(--c-text);
  margin: 4px 0 0;
}

.modal-close-btn {
  width: var(--tap);
  height: var(--tap);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--r-pill);
  background: transparent;
  border: 1px solid var(--c-border);
  color: var(--c-text-2);
  cursor: pointer;
  flex-shrink: 0;
}

.modal-close-btn:hover {
  background: var(--c-surface-2);
  color: var(--c-text);
}

.profile-modal-body {
  padding: var(--s-5);
}

.profile-avatar-banner {
  display: flex;
  align-items: center;
  gap: var(--s-4);
  background: var(--c-surface-2);
  border: 1px solid var(--c-border);
  border-radius: var(--r-md);
  padding: var(--s-4);
  margin-bottom: var(--s-4);
}

.profile-avatar-big {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background: var(--c-primary);
  color: var(--c-on-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--fs-20);
  font-weight: 700;
  overflow: hidden;
  flex-shrink: 0;
}

.profile-avatar-big img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.avatar-banner-text h3 {
  margin: 0 0 6px;
  font-size: var(--fs-18);
  color: var(--c-text);
}

.badge-role {
  display: inline-flex;
  font-size: var(--fs-12);
  font-weight: 700;
  background: var(--c-primary-soft);
  color: var(--c-primary-hover);
  padding: 4px 10px;
  border-radius: var(--r-pill);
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
  gap: 6px var(--s-3);
  padding-bottom: var(--s-2);
  border-bottom: 1px dashed var(--c-border);
  font-size: var(--fs-14);
}

.detail-row:last-child {
  border-bottom: none;
  padding-bottom: 0;
}

.detail-label {
  color: var(--c-text-2);
}

.detail-val {
  color: var(--c-text);
  word-break: break-word;
}

.profile-modal-footer {
  padding: var(--s-4) var(--s-5);
  border-top: 1px solid var(--c-border);
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: var(--s-2);
  background: var(--c-bg);
}

.modal-btn-secondary {
  min-height: var(--tap);
  padding: 0 var(--s-4);
  border-radius: var(--r-pill);
  border: 1px solid var(--c-border);
  color: var(--c-text);
  background: var(--c-surface);
  font-size: var(--fs-13);
  font-weight: 600;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.modal-btn-secondary:hover {
  border-color: var(--c-primary);
  color: var(--c-primary);
}

.modal-btn-primary {
  min-height: var(--tap);
  padding: 0 var(--s-4);
  border-radius: var(--r-pill);
  border: none;
  color: var(--c-on-primary);
  background: var(--c-primary);
  font-size: var(--fs-13);
  font-weight: 600;
  cursor: pointer;
}

.modal-btn-primary:hover {
  background: var(--c-primary-hover);
}

@media (min-width: 768px) {
  .user-display-name,
  .admin-status-label {
    display: inline;
  }
}
</style>
