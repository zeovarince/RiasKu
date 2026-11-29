<script setup>
import { useRoute } from 'vue-router'
import '@/assets/auth-login.css'
import AppIcon from '@/components/AppIcon.vue'
import ProductImage from '@/components/ProductImage.vue'
import brandIcon from '@/assets/auth/brand-icon.png'

defineProps({
  active: { type: String, default: 'login' },
  title: { type: String, required: true },
  subtitle: { type: String, required: true },
  showTabs: { type: Boolean, default: true },
  badge: { type: String, default: '' },
})

const route = useRoute()

function tabLocation(name) {
  return { name, query: route.query }
}
</script>

<template>
  <div class="auth-redesign shell">
    <!-- Panel Kiri Desktop: Editorial Studio Rias Surabaya (selaras dengan toko, menggantikan U-13) -->
    <aside class="visual" aria-label="Studio Rias Surabaya">
      <div class="visual-inner">
        <div class="visual-brand">RiasKu<span>.</span></div>
        <h2 class="visual-headline">Meja rias tepercaya untuk setiap momen istimewa Anda.</h2>
        <p class="visual-copy">
          Temukan koleksi makeup terkurasi, stok transparan, hingga konsultasi shade bersama Asisten AI.
        </p>

        <div class="visual-product-showcase">
          <div class="showcase-card showcase-main">
            <ProductImage
              src="/images/products/velvet-matte-cushion.jpg"
              alt="Velvet Matte Cushion RiasKu"
              fallback-art="cushion"
              width="280"
              height="280"
              loading="eager"
              fetchpriority="high"
            />
          </div>
          <div class="showcase-card showcase-side">
            <ProductImage
              src="/images/products/glaze-tinted-lip-oil.jpg"
              alt="Glaze Tinted Lip Oil RiasKu"
              fallback-art="lip"
              width="220"
              height="220"
              loading="eager"
            />
          </div>
        </div>

        <ul class="visual-highlights">
          <li>
            <AppIcon name="shield-check" :size="18" />
            <span>Produk terkurasi &amp; izin BPOM jelas</span>
          </li>
          <li>
            <AppIcon name="truck" :size="18" />
            <span>Tersedia COD langsung area Kota Surabaya</span>
          </li>
          <li>
            <AppIcon name="sparkles" :size="18" />
            <span>Rekomendasi shade personal dari Asisten AI</span>
          </li>
        </ul>
      </div>
    </aside>

    <!-- Panel Kanan / Mobile Full View: Form Auth -->
    <main class="panel">
      <div class="panel-top">
        <RouterLink class="brand" to="/" aria-label="RiasKu, ke beranda">
          <img class="brand-icon" :src="brandIcon" alt="" width="38" height="39" />
          <span class="brand-text">RiasKu<span>.</span></span>
        </RouterLink>
        <RouterLink class="back" to="/">
          <AppIcon name="arrow-left" :size="16" />
          <span>Kembali ke toko</span>
        </RouterLink>
      </div>

      <div class="panel-main">
        <div class="card">
          <nav v-if="showTabs" class="tabs" role="tablist" aria-label="Masuk atau daftar" :data-active="active">
            <span class="tab-ind" aria-hidden="true"></span>
            <RouterLink class="tab" :to="tabLocation('login')" role="tab" :aria-selected="active === 'login'" :tabindex="active === 'login' ? 0 : -1">Masuk</RouterLink>
            <RouterLink class="tab" :to="tabLocation('register')" role="tab" :aria-selected="active === 'register'" :tabindex="active === 'register' ? 0 : -1">Daftar</RouterLink>
          </nav>

          <section class="pane active" role="tabpanel">
            <div v-if="badge" class="badge-wrapper">
              <span class="stock-pill pill-info">{{ badge }}</span>
            </div>
            <h1>{{ title }}</h1>
            <p class="sub">{{ subtitle }}</p>
            <slot />
          </section>
        </div>
      </div>
    </main>
  </div>
</template>

<style scoped>
.badge-wrapper {
  margin-bottom: var(--s-3);
}

.brand-text {
  font-family: var(--font-display);
  font-size: var(--fs-24);
  font-weight: 700;
  color: var(--c-text);
  letter-spacing: -0.02em;
}

.brand-text span {
  color: var(--c-primary);
}
</style>
