<script setup>
import { computed, defineAsyncComponent, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import AppHeader from '@/components/AppHeader.vue'
import AppFooter from '@/components/AppFooter.vue'
import AppIcon from '@/components/AppIcon.vue'
import MobileBottomNav from '@/components/MobileBottomNav.vue'
import OfflineBanner from '@/components/OfflineBanner.vue'
import { useStoreSettingsStore } from '@/stores/storeSettings'
import { useUiStore } from '@/stores/ui'
import { buildWhatsAppUrl } from '@/utils/whatsapp'

const GlobalModalHost = defineAsyncComponent(() => import('@/components/GlobalModalHost.vue'))
const MobileSearchOverlay = defineAsyncComponent(() => import('@/components/MobileSearchOverlay.vue'))
const MobileAccountSheet = defineAsyncComponent(() => import('@/components/MobileAccountSheet.vue'))
const PwaUpdateToast = defineAsyncComponent(() => import('@/components/PwaUpdateToast.vue'))

const route = useRoute()
const ui = useUiStore()
const storeSettings = useStoreSettingsStore()
const whatsappUrl = computed(() => buildWhatsAppUrl(storeSettings.settings))
const showFloatingWhatsapp = computed(() => {
  return (
    storeSettings.hasActiveWhatsApp
    && Boolean(whatsappUrl.value)
    && !ui.hasStickyBottomBar
    && route.name !== 'ai-assistant'
  )
})

onMounted(() => storeSettings.load())
</script>

<template>
  <div class="customer-app">
    <OfflineBanner />
    <AppHeader />
    <main id="main-content" class="page-main" :class="{ 'has-sticky-bar': ui.hasStickyBottomBar }">
      <RouterView />
    </main>
    <AppFooter />

    <a
      v-if="showFloatingWhatsapp"
      class="whatsapp-float"
      :href="whatsappUrl"
      target="_blank"
      rel="noopener noreferrer"
      :aria-label="`Hubungi ${storeSettings.settings.store_name} melalui WhatsApp`"
    >
      <AppIcon name="whatsapp" :size="24" />
    </a>

    <MobileBottomNav />
    <MobileSearchOverlay v-if="ui.searchOverlayOpen" />
    <MobileAccountSheet v-if="ui.accountSheetOpen" />
    <PwaUpdateToast v-if="ui.swUpdateAvailable" />
    <GlobalModalHost v-if="ui.activeModal" />
  </div>
</template>
