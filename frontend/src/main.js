import { createApp } from 'vue'
import { createPinia } from 'pinia'

import App from './App.vue'
import router from './router'
import { useAuthStore } from './stores/auth'
import { useUiStore } from './stores/ui'
import './assets/tokens.css'
import './assets/main.css'

const app = createApp(App)
const pinia = createPinia()

app.use(pinia)
app.use(router)

window.addEventListener('riasku:unauthorized', () => {
  const auth = useAuthStore(pinia)
  const adminArea = window.location.pathname.startsWith('/admin')
  auth.clearSession()
  router.replace(adminArea ? '/admin/login' : '/auth/login')
})

const ui = useUiStore(pinia)

window.addEventListener('online', () => ui.setOffline(false))
window.addEventListener('offline', () => ui.setOffline(true))

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault()
  ui.setInstallPrompt(event)
})

window.addEventListener('appinstalled', () => {
  ui.markInstalled()
})

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const hadController = Boolean(navigator.serviceWorker.controller)
  let isRefreshing = false

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || isRefreshing) return
    isRefreshing = true
    window.location.reload()
  })

  window.addEventListener('load', () => {
    window.setTimeout(() => {
      navigator.serviceWorker.register('/sw.js')
        .then((registration) => {
          if (registration.waiting) {
            ui.setSwWaiting(registration.waiting)
          }

          registration.addEventListener('updatefound', () => {
            const nextWorker = registration.installing
            if (!nextWorker) return

            nextWorker.addEventListener('statechange', () => {
              if (nextWorker.state === 'installed' && navigator.serviceWorker.controller) {
                ui.setSwWaiting(nextWorker)
              }
            })
          })
        })
        .catch(() => {
          // SW registration errors must never block the UI
        })
    }, 600)
  })
}

app.mount('#app')
