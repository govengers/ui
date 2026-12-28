<script setup lang="ts">
// A date that answers what somebody just typed: later comes up from below, sooner down from above, so
// that the direction is seen before the figure is read.
import { ref, watch } from 'vue'
import { useWords } from '../words'

const props = defineProps<{ date: string }>()
const words = useWords()
const way = ref<'later' | 'sooner'>('later')
watch(() => props.date, (now, before) => { way.value = now > before ? 'later' : 'sooner' }, { flush: 'sync' })
</script>

<template>
  <span class="moving" :data-way="way"><Transition name="moving"><span :key="date" class="moving__date">{{ words.weekday(date) }}</span></Transition></span>
</template>

<style scoped>
.moving { display: inline-grid; overflow: clip; --_way: 1; }
.moving[data-way="sooner"] { --_way: -1; }
.moving__date { grid-area: 1 / 1; }
.moving-enter-active, .moving-leave-active { transition: translate var(--ui-duration) var(--ui-ease), opacity var(--ui-duration) var(--ui-ease); }
.moving-enter-from { translate: 0 calc(var(--_way) * 100%); opacity: 0; }
.moving-leave-to { translate: 0 calc(var(--_way) * -100%); opacity: 0; }
@media (prefers-reduced-motion: reduce) { .moving-enter-from, .moving-leave-to { translate: none; } }
</style>
