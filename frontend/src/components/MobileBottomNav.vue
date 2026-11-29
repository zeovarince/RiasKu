<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import { useUiStore } from '@/stores/ui'
import { useAuthStore } from '@/stores/auth'

const route = useRoute()
const ui = useUiStore()
const auth = useAuthStore()

const isAuthenticated = computed(() => auth.isAuthenticated)
const isHidden = computed(() => ui.hasStickyBottomBar)

function isActive(name) {
  if (name === 'products') {
    return route.name === 'products' || route.name === 'product-detail'
  }
  return route.name === name
}
</script>

<template>
  <nav
    v-if="!isHidden"
    class="mobile-bottom-nav"
    aria-label="Navigasi bawah aplikasi"
  >
    <RouterLink to="/" class="tab-item" :class="{ active: isActive('home') }">
      <AppIcon name="home" :size="22" />
      <span>Beranda</span>
    </RouterLink>

    <RouterLink to="/products" class="tab-item" :class="{ active: isActive('products') }">
      <AppIcon name="grid" :size="22" />
      <span>Katalog</span>
    </RouterLink>

    <RouterLink to="/ai-assistant" class="tab-item" :class="{ active: isActive('ai-assistant') }">
      <AppIcon name="sparkles" :size="22" />
      <span>Tanya AI</span>
    </RouterLink>

    <RouterLink to="/orders/track" class="tab-item" :class="{ active: isActive('order-track') }">
      <AppIcon name="receipt" :size="22" />
      <span>Pesanan</span>
    </RouterLink>

    <button
      type="button"
      class="tab-item"
      :class="{ active: ui.accountSheetOpen || isAuthenticated }"
      aria-haspopup="dialog"
      :aria-expanded="ui.accountSheetOpen"
      @click="ui.openAccountSheet()"
    >
      <AppIcon name="user" :size="22" />
      <span>Akun</span>
    </button>
  </nav>
</template>

<style scoped>
.mobile-bottom-nav {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 100;
  height: calc(var(--tabbar-h) + env(safe-area-inset-bottom, 0px));
  padding-bottom: env(safe-area-inset-bottom, 0px);
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  align-items: center;
  border-top: 1px solid var(--c-border);
  background: rgb(255 250 248 / 0.96);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  box-shadow: 0 -2px 12px rgb(63 38 48 / 0.06);
}

@media (min-width: 1024px) {
  .mobile-bottom-nav {
    display: none;
  }
}

.tab-item {
  min-height: 52px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  padding: 4px 2px;
  border: 0;
  background: transparent;
  color: var(--c-text-2);
  font-size: var(--fs-12);
  font-weight: 600;
  line-height: 1.1;
  text-align: center;
  transition: color var(--dur-1) var(--ease);
}

.tab-item.active {
  color: var(--c-primary);
  font-weight: 700;
}
</style>

