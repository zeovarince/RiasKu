<script setup>
import { computed, onMounted } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import { useAuthStore } from '@/stores/auth'
import { useStoreSettingsStore } from '@/stores/storeSettings'
import { buildWhatsAppUrl } from '@/utils/whatsapp'

const auth = useAuthStore()
const isCustomer = computed(() => auth.isAuthenticated && auth.user?.account_type === 'pelanggan')
const store = useStoreSettingsStore()
const whatsappUrl = computed(() => buildWhatsAppUrl(store.settings))

onMounted(() => store.load())
</script>

<template>
  <footer class="site-footer">
    <div class="footer-inner">
      <div class="footer-brand-col">
        <div class="footer-brand">{{ store.settings.store_name || 'RiasKu' }}<span>.</span></div>
        <p class="footer-tagline">
          {{ store.settings.store_tagline || 'Kosmetik pilihan terkurasi & layanan tata rias profesional Surabaya.' }}
        </p>

        <ul class="footer-contact-list">
          <li v-if="store.settings.store_address">
            <AppIcon name="map-pin" :size="16" />
            <span>{{ store.settings.store_address }}</span>
          </li>
          <li v-if="store.settings.operational_hours">
            <AppIcon name="clock" :size="16" />
            <span>{{ store.settings.operational_hours }}</span>
          </li>
          <li v-if="store.hasActiveWhatsApp && whatsappUrl">
            <AppIcon name="whatsapp" :size="16" />
            <a :href="whatsappUrl" target="_blank" rel="noopener noreferrer">
              WhatsApp {{ store.settings.whatsapp_number }}
            </a>
          </li>
        </ul>
      </div>

      <nav class="footer-nav" aria-label="Navigasi footer">
        <RouterLink to="/">Beranda</RouterLink>
        <RouterLink to="/products">Katalog</RouterLink>
        <RouterLink to="/consultation">Konsultasi Rias</RouterLink>
        <RouterLink to="/ai-assistant">Asisten AI</RouterLink>
        <RouterLink to="/orders/track">Cek Resi &amp; Status</RouterLink>
        <RouterLink v-if="isCustomer" to="/checkout">Checkout &amp; COD Surabaya</RouterLink>
      </nav>
    </div>

    <div class="footer-bottom">
      <small>© {{ new Date().getFullYear() }} {{ store.settings.store_name || 'RiasKu' }}. Hak cipta dilindungi.</small>
    </div>
  </footer>
</template>

<style scoped>
.site-footer {
  border-top: 1px solid var(--c-border);
  background: var(--c-surface);
  color: var(--c-text);
  padding-bottom: calc(var(--tabbar-h) + env(safe-area-inset-bottom, 0px));
}

@media (min-width: 1024px) {
  .site-footer {
    padding-bottom: 0;
  }
}

.footer-inner {
  max-width: var(--container);
  margin: 0 auto;
  padding: var(--s-8) var(--gutter) var(--s-6);
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--s-6);
}

@media (min-width: 768px) {
  .footer-inner {
    grid-template-columns: 1.3fr 1fr;
    align-items: start;
    gap: var(--s-10);
  }
}

.footer-brand {
  font-family: var(--font-display);
  font-size: var(--fs-24);
  font-weight: 700;
  color: var(--c-text);
}

.footer-brand span {
  color: var(--c-primary);
}

.footer-tagline {
  margin: var(--s-2) 0 var(--s-4);
  max-width: 46ch;
  font-size: var(--fs-14);
  color: var(--c-text-2);
  line-height: var(--lh-normal);
}

.footer-contact-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: var(--s-2);
}

.footer-contact-list li {
  display: flex;
  align-items: flex-start;
  gap: var(--s-2);
  font-size: var(--fs-14);
  color: var(--c-text-2);
}

.footer-contact-list a {
  color: var(--c-primary);
  font-weight: 600;
}

.footer-contact-list a:hover {
  text-decoration: underline;
}

.footer-nav {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--s-2) var(--s-4);
}

.footer-nav a {
  min-height: var(--tap);
  display: inline-flex;
  align-items: center;
  font-size: var(--fs-14);
  font-weight: 600;
  color: var(--c-text);
  transition: color var(--dur-1) var(--ease);
}

.footer-nav a:hover {
  color: var(--c-primary);
}

.footer-bottom {
  max-width: var(--container);
  margin: 0 auto;
  padding: var(--s-4) var(--gutter);
  border-top: 1px solid var(--c-border);
  font-size: var(--fs-13);
  color: var(--c-text-2);
}

.footer-bottom small {
  font-size: var(--fs-13);
}
</style>
