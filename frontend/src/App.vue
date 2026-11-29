<script setup>
import { onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useCartStore } from '@/stores/cart'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const cart = useCartStore()

function handleUnauthorized() {
  cart.resetCart()
  auth.clearSession()
  const isAdminRoute = route.path.startsWith('/admin')
  const targetRoute = isAdminRoute ? 'admin-login' : 'login'
  router.push({ name: targetRoute, query: { redirect: route.fullPath } })
}

function dismissPreloader() {
  try {
    sessionStorage.setItem('riasku_pwa_booted', '1')
  } catch {
    // Ignore storage quota / privacy mode errors
  }

  if (typeof window.__RIASKU_PRELOADER_DELAY_TIMER__ === 'number') {
    window.clearTimeout(window.__RIASKU_PRELOADER_DELAY_TIMER__)
    window.__RIASKU_PRELOADER_DELAY_TIMER__ = undefined
  }

  const preloader = document.getElementById('riasku-preloader')
  document.documentElement.dataset.appReady = 'true'

  if (!preloader || preloader.dataset.dismissed === 'true') {
    preloader?.remove()
    document.getElementById('riasku-preloader-style')?.remove()
    return
  }

  const wasVisible = preloader.classList.contains('is-visible')
  preloader.dataset.dismissed = 'true'

  const cleanup = () => {
    preloader.remove()
    document.getElementById('riasku-preloader-style')?.remove()
  }

  if (!wasVisible) {
    cleanup()
    return
  }

  preloader.classList.remove('is-visible')
  preloader.classList.add('is-exiting')

  const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
  if (prefersReduced) {
    cleanup()
    return
  }

  let finished = false
  const finishOnce = () => {
    if (finished) return
    finished = true
    cleanup()
  }

  preloader.addEventListener('transitionend', finishOnce, { once: true })
  window.setTimeout(finishOnce, 220)
}

onMounted(() => {
  window.addEventListener('riasku:unauthorized', handleUnauthorized)
  dismissPreloader()
})

onUnmounted(() => {
  window.removeEventListener('riasku:unauthorized', handleUnauthorized)
})
</script>

<template>
  <RouterView />
</template>
