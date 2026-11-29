<script setup>
import AppIcon from '@/components/AppIcon.vue'

defineProps({
  name: { type: String, required: true },
  size: { type: Number, default: 19 },
})
</script>

<template>
  <AppIcon :name="name" :size="size" />
</template>
