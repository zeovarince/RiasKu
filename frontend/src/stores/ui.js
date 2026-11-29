import { computed, ref } from 'vue'
import { defineStore } from 'pinia'

export const useUiStore = defineStore('ui', () => {
  // Modal global yang sudah ada (jangan ubah kontraknya)
  const activeModal = ref(null)

  function openModal(type, payload = {}) {
    activeModal.value = { type, payload }
  }

  function closeModal() {
    activeModal.value = null
  }

  // State UI murni untuk shell mobile & PWA
  const hasStickyBottomBar = ref(false)
  const searchOverlayOpen = ref(false)
  const accountSheetOpen = ref(false)

  // State PWA & konektivitas
  const isOffline = ref(typeof navigator !== 'undefined' ? !navigator.onLine : false)
  const swUpdateAvailable = ref(false)
  const waitingWorker = ref(null)
  const deferredInstallPrompt = ref(null)
  const isPwaInstalled = ref(
    typeof window !== 'undefined'
    && (
      window.matchMedia?.('(display-mode: standalone)')?.matches
      || window.navigator?.standalone === true
    ),
  )

  const isIosDevice = computed(() => {
    if (typeof navigator === 'undefined') return false
    const ua = navigator.userAgent || ''
    return /iphone|ipad|ipod/i.test(ua) && !window.MSStream
  })

  const canPromptInstall = computed(() => Boolean(deferredInstallPrompt.value) && !isPwaInstalled.value)

  function setStickyBottomBar(active) {
    hasStickyBottomBar.value = Boolean(active)
  }

  function openSearchOverlay() {
    accountSheetOpen.value = false
    searchOverlayOpen.value = true
  }

  function closeSearchOverlay() {
    searchOverlayOpen.value = false
  }

  function openAccountSheet() {
    searchOverlayOpen.value = false
    accountSheetOpen.value = true
  }

  function closeAccountSheet() {
    accountSheetOpen.value = false
  }

  function setOffline(value) {
    isOffline.value = Boolean(value)
  }

  function setSwWaiting(worker) {
    waitingWorker.value = worker || null
    swUpdateAvailable.value = Boolean(worker)
  }

  function applySwUpdate() {
    if (waitingWorker.value) {
      waitingWorker.value.postMessage({ type: 'SKIP_WAITING' })
    }
    swUpdateAvailable.value = false
  }

  function setInstallPrompt(event) {
    deferredInstallPrompt.value = event || null
  }

  function markInstalled() {
    deferredInstallPrompt.value = null
    isPwaInstalled.value = true
  }

  async function triggerInstall() {
    const promptEvent = deferredInstallPrompt.value
    if (!promptEvent) return { outcome: 'unavailable' }

    promptEvent.prompt()
    const choice = await promptEvent.userChoice
    if (choice?.outcome === 'accepted') {
      markInstalled()
    } else {
      deferredInstallPrompt.value = null
    }
    return choice
  }

  return {
    activeModal,
    openModal,
    closeModal,
    hasStickyBottomBar,
    searchOverlayOpen,
    accountSheetOpen,
    isOffline,
    swUpdateAvailable,
    deferredInstallPrompt,
    isPwaInstalled,
    isIosDevice,
    canPromptInstall,
    setStickyBottomBar,
    openSearchOverlay,
    closeSearchOverlay,
    openAccountSheet,
    closeAccountSheet,
    setOffline,
    setSwWaiting,
    applySwUpdate,
    setInstallPrompt,
    markInstalled,
    triggerInstall,
  }
})
