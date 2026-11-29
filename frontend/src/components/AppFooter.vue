<script setup>
import { computed, onMounted } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import { useAuthStore } from '@/stores/auth'
import { useStoreSettingsStore } from '@/stores/storeSettings'

const auth = useAuthStore()
const isCustomer = computed(() => auth.isAuthenticated && auth.user?.account_type === 'pelanggan')
const store = useStoreSettingsStore()

onMounted(() => store.load())
</script>

<template>
  <footer class="site-footer">
    <div class="footer-inner">
      <div class="footer-brand-col">
        <RouterLink to="/" class="footer-brand-lockup" aria-label="RiasKu beranda">
          <picture class="footer-logo" aria-hidden="true">
            <source srcset="/images/riasku-logo.webp" type="image/webp" />
            <img src="/images/riasku-logo.png" alt="" width="44" height="44" loading="lazy" decoding="async" />
          </picture>
          <div class="footer-brand-text">
            <span class="footer-brand">{{ store.settings.store_name || 'RiasKu' }}<span>.</span></span>
            <span class="footer-brand-sub">Beauty &amp; Makeup Studio Surabaya</span>
          </div>
        </RouterLink>

        <p class="footer-tagline">
          {{ store.settings.store_tagline || 'Kosmetik pilihan terkurasi & layanan tata rias profesional untuk keseharian dan momen istimewa di Surabaya.' }}
        </p>

        <ul class="footer-contact-list">
          <li>
            <AppIcon name="map-pin" :size="16" class="footer-contact-icon" />
            <span>Perumahan Palm Oasis</span>
          </li>
          <li>
            <AppIcon name="clock" :size="16" class="footer-contact-icon" />
            <span class="tabular-nums">Buka Minggu, 08.00 – 16.00 WIB</span>
          </li>
        </ul>
      </div>

      <nav class="footer-nav-col" aria-label="Navigasi belanja">
        <h2 class="footer-col-title">Belanja</h2>
        <div class="footer-links">
          <RouterLink to="/">Beranda</RouterLink>
          <RouterLink to="/products">Katalog Produk</RouterLink>
          <RouterLink to="/orders/track">Cek Resi &amp; Status</RouterLink>
          <RouterLink v-if="isCustomer" to="/checkout">Checkout &amp; COD Surabaya</RouterLink>
        </div>
      </nav>

      <nav class="footer-nav-col" aria-label="Layanan studio">
        <h2 class="footer-col-title">Layanan Studio</h2>
        <div class="footer-links">
          <RouterLink to="/consultation">Konsultasi Rias</RouterLink>
          <RouterLink to="/ai-assistant">Asisten AI RiasKu</RouterLink>
          <RouterLink to="/cart">Keranjang Belanja</RouterLink>
        </div>
        <p class="footer-assurance">
          Produk terkurasi BPOM · Pembayaran Midtrans &amp; COD Kota Surabaya.
        </p>
      </nav>
    </div>

    <div class="footer-bottom">
      <div class="footer-bottom-inner">
        <div class="footer-bottom-brand">
          <picture class="footer-bottom-logo" aria-hidden="true">
            <source srcset="/images/riasku-logo.webp" type="image/webp" />
            <img src="/images/riasku-logo.png" alt="" width="24" height="24" loading="lazy" decoding="async" />
          </picture>
          <small>© {{ new Date().getFullYear() }} {{ store.settings.store_name || 'RiasKu' }}. Hak cipta dilindungi.</small>
        </div>
        <span class="footer-bottom-note">Studio Rias Surabaya</span>
      </div>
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
  padding: var(--s-10) var(--gutter) var(--s-8);
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--s-8);
}

@media (min-width: 768px) {
  .footer-inner {
    grid-template-columns: 1.5fr 0.85fr 1fr;
    align-items: start;
    gap: var(--s-8);
  }
}

@media (min-width: 1024px) {
  .footer-inner {
    padding: var(--s-12) var(--gutter) var(--s-8);
    gap: var(--s-10);
  }
}

.footer-brand-lockup {
  display: inline-flex;
  align-items: center;
  gap: var(--s-3);
  margin-bottom: var(--s-3);
}

.footer-logo {
  width: 44px;
  height: 44px;
  border-radius: 10px;
  overflow: hidden;
  flex-shrink: 0;
  box-shadow: var(--shadow-1);
}

.footer-logo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.footer-brand-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.footer-brand {
  font-family: var(--font-display);
  font-size: var(--fs-24);
  font-weight: 700;
  line-height: 1.1;
  letter-spacing: -0.02em;
  color: var(--c-text);
}

.footer-brand span {
  color: var(--c-primary);
}

.footer-brand-sub {
  font-size: var(--fs-13);
  font-weight: 500;
  color: var(--c-text-2);
}

.footer-tagline {
  margin: 0 0 var(--s-4);
  max-width: 42ch;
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
  align-items: center;
  gap: var(--s-2);
  font-size: var(--fs-14);
  color: var(--c-text-2);
}

.footer-contact-icon {
  color: var(--c-primary);
  flex-shrink: 0;
}

.footer-col-title {
  margin: 0 0 var(--s-3);
  font-family: var(--font-body);
  font-size: var(--fs-13);
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--c-text-2);
}

.footer-links {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.footer-links a {
  min-height: var(--tap);
  display: inline-flex;
  align-items: center;
  width: fit-content;
  font-size: var(--fs-14);
  font-weight: 600;
  color: var(--c-text);
  transition: color var(--dur-1) var(--ease);
}

.footer-links a:hover {
  color: var(--c-primary);
}

.footer-assurance {
  margin: var(--s-4) 0 0;
  padding-top: var(--s-3);
  border-top: 1px solid var(--c-border);
  font-size: var(--fs-13);
  color: var(--c-text-2);
  line-height: var(--lh-normal);
  max-width: 32ch;
}

.footer-bottom {
  border-top: 1px solid var(--c-border);
  background: var(--c-bg);
}

.footer-bottom-inner {
  max-width: var(--container);
  margin: 0 auto;
  padding: var(--s-4) var(--gutter);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--s-3);
  font-size: var(--fs-13);
  color: var(--c-text-2);
}

@media (min-width: 1024px) {
  .footer-bottom-inner {
    padding-right: calc(var(--gutter) + 64px);
  }
}

.footer-bottom-brand {
  display: inline-flex;
  align-items: center;
  gap: var(--s-2);
}

.footer-bottom-logo {
  width: 24px;
  height: 24px;
  border-radius: 6px;
  overflow: hidden;
  flex-shrink: 0;
}

.footer-bottom-logo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.footer-bottom-brand small {
  font-size: var(--fs-13);
  color: var(--c-text-2);
}

.footer-bottom-note {
  font-size: var(--fs-13);
  font-weight: 500;
  color: var(--c-text-2);
}
</style>
