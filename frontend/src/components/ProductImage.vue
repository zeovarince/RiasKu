<script setup>
import { computed, ref, watch } from 'vue'
import ProductArtwork from '@/components/ProductArtwork.vue'
import { getWebpUrl } from '@/utils/productImage'

const props = defineProps({
  src: { type: String, default: '' },
  alt: { type: String, default: 'Produk RiasKu' },
  fallbackArt: { type: String, default: 'cushion' },
  width: { type: [Number, String], default: 320 },
  height: { type: [Number, String], default: 320 },
  loading: { type: String, default: 'lazy' },
  fetchpriority: { type: String, default: undefined },
  objectPosition: { type: String, default: 'center' },
  sizes: { type: String, default: undefined },
})

const hasFailed = ref(false)

watch(() => props.src, () => {
  hasFailed.value = false
})

const webpSrc = computed(() => getWebpUrl(props.src))
const showPhoto = computed(() => Boolean(props.src) && !hasFailed.value)
</script>

<template>
  <picture v-if="showPhoto" class="product-picture">
    <source v-if="webpSrc" :srcset="webpSrc" type="image/webp" :sizes="sizes" />
    <img
      :src="src"
      :alt="alt"
      :width="width"
      :height="height"
      :loading="loading"
      :fetchpriority="fetchpriority"
      :decoding="fetchpriority === 'high' ? 'sync' : 'async'"
      class="product-picture-img"
      :class="{ 'pos-portrait-top': objectPosition.includes('20%') || objectPosition === 'top' }"
      @error="hasFailed = true"
    />
  </picture>
  <div v-else class="product-picture-fallback">
    <ProductArtwork :type="fallbackArt" />
  </div>
</template>

<style scoped>
.product-picture {
  width: 100%;
  height: 100%;
  display: block;
  background: var(--c-surface-2);
}

.product-picture-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center;
  display: block;
}

.product-picture-img.pos-portrait-top {
  object-position: center 20%;
}

.product-picture-fallback {
  width: 100%;
  height: 100%;
  display: grid;
  place-items: center;
  padding: var(--s-4);
  background: var(--c-surface-2);
}
</style>

