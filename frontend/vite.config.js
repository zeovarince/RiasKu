import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueJsx from '@vitejs/plugin-vue-jsx'
import vueDevTools from 'vite-plugin-vue-devtools'

function preloadLandingChunks() {
  return {
    name: 'riasku-preload-landing-chunks',
    transformIndexHtml(html, ctx) {
      if (!ctx.bundle) return html
      const visitedJs = new Set()
      const cssFiles = new Set()
      const queue = []

      for (const [fileName, item] of Object.entries(ctx.bundle)) {
        if (
          item.type === 'chunk'
          && (fileName.startsWith('assets/CustomerLayout-') || fileName.startsWith('assets/HomeView-'))
        ) {
          queue.push(fileName)
        }
      }

      while (queue.length > 0) {
        const current = queue.shift()
        if (visitedJs.has(current)) continue
        visitedJs.add(current)

        const chunk = ctx.bundle[current]
        if (!chunk || chunk.type !== 'chunk') continue

        for (const dep of chunk.imports || []) {
          if (!visitedJs.has(dep)) queue.push(dep)
        }
        for (const css of chunk.viteMetadata?.importedCss || []) {
          cssFiles.add(css)
        }
      }

      const tags = []
      for (const jsFile of visitedJs) {
        if (!html.includes(`/${jsFile}`)) {
          tags.push({ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: '', href: `/${jsFile}` }, injectTo: 'head' })
        }
      }
      for (const cssFile of cssFiles) {
        if (!html.includes(`/${cssFile}`)) {
          tags.push({ tag: 'link', attrs: { rel: 'preload', as: 'style', crossorigin: '', href: `/${cssFile}` }, injectTo: 'head' })
        }
      }
      return { html, tags }
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    vueJsx(),
    vueDevTools(),
    preloadLandingChunks(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (
            id.includes('node_modules/vue/')
            || id.includes('node_modules/@vue/')
            || id.includes('node_modules/vue-router/')
            || id.includes('node_modules/pinia/')
          ) {
            return 'vendor-vue'
          }
          if (id.includes('node_modules/axios/')) {
            return 'vendor-http'
          }
        },
      },
    },
  },
})
