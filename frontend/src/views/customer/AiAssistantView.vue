<script setup>
import AiChatPanel from '@/components/AiChatPanel.vue'
</script>

<template>
  <section class="ai-workspace-page">
    <AiChatPanel mode="page" />
  </section>
</template>

<style scoped>
.ai-workspace-page {
  width: 100%;
  background: var(--c-bg);
  min-height: calc(100dvh - var(--header-h) - var(--tabbar-h) - env(safe-area-inset-bottom, 0px));
  display: flex;
  flex-direction: column;
}

@media (min-width: 1024px) {
  .ai-workspace-page {
    min-height: calc(100dvh - var(--header-h));
  }
}
</style>
