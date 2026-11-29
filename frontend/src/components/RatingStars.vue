<script setup>
import { computed, ref } from 'vue'
import AppIcon from '@/components/AppIcon.vue'

const props = defineProps({
  modelValue: {
    type: Number,
    default: 0,
  },
  interactive: {
    type: Boolean,
    default: false,
  },
  size: {
    type: String,
    default: '1.1rem',
  },
})

const emit = defineEmits(['update:modelValue'])
const hoverValue = ref(0)

const iconSize = computed(() => {
  const num = parseFloat(props.size)
  if (!Number.isFinite(num)) return 16
  if (props.size.includes('rem')) return Math.max(14, Math.round(num * 16))
  return Math.max(14, Math.round(num))
})

function selectStar(star) {
  if (!props.interactive) return
  emit('update:modelValue', star)
}
</script>

<template>
  <div
    class="rating-stars"
    :class="{ 'is-interactive': interactive }"
    role="img"
    :aria-label="`Rating ${modelValue} dari 5 bintang`"
  >
    <template v-if="interactive">
      <button
        v-for="star in 5"
        :key="star"
        type="button"
        class="star-btn"
        :class="{ filled: star <= (hoverValue || Math.round(modelValue)) }"
        :aria-label="`Beri ${star} bintang`"
        @mouseenter="hoverValue = star"
        @mouseleave="hoverValue = 0"
        @click="selectStar(star)"
      >
        <AppIcon name="star" :size="iconSize" :filled="star <= (hoverValue || Math.round(modelValue))" />
      </button>
    </template>
    <template v-else>
      <span
        v-for="star in 5"
        :key="star"
        class="star-glyph"
        :class="{ filled: star <= Math.round(modelValue) }"
        aria-hidden="true"
      >
        <AppIcon name="star" :size="iconSize" :filled="star <= Math.round(modelValue)" />
      </span>
    </template>
  </div>
</template>

<style scoped>
.rating-stars {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}

.star-glyph,
.star-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  background: none;
  color: var(--c-border);
  transition: transform var(--dur-1) var(--ease), color var(--dur-1) var(--ease);
}

.star-glyph.filled,
.star-btn.filled {
  color: #c9811b;
}

.is-interactive {
  gap: 4px;
}

.is-interactive .star-btn {
  min-width: var(--tap);
  min-height: var(--tap);
  border-radius: var(--r-sm);
  cursor: pointer;
}

.is-interactive .star-btn:hover {
  transform: scale(1.1);
}
</style>