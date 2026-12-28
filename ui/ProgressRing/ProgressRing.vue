<script setup lang="ts">
// ProgressRing: a share of a whole as a ring with the percentage in it. For one share beside other
// figures; a task that runs is a JobProgress.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatPercent } from '../format'

const props = defineProps<{
  /** 0 to 1; anything outside is drawn as the nearest end. */
  value: number
  /** What the share is of, "Active customers". */
  label: string
}>()

const { locale } = useI18n()
const share = computed(() => (Number.isFinite(props.value) ? Math.min(Math.max(props.value, 0), 1) : 0))
const text = computed(() => formatPercent(share.value, locale.value))
</script>

<template>
  <div class="ui-ring" role="img" :aria-label="`${label}: ${text}`">
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="43" class="ui-ring__track" />
      <circle v-if="share > 0" cx="50" cy="50" r="43" pathLength="100" class="ui-ring__bar" :stroke-dasharray="`${share * 100} 100`" transform="rotate(-90 50 50)" />
    </svg>
    <span class="ui-ring__text ui-display" aria-hidden="true">{{ text }}</span>
  </div>
</template>

<style scoped>
.ui-ring { position: relative; display: grid; place-items: center; width: 100%; max-width: 10rem; aspect-ratio: 1; }
.ui-ring svg { width: 100%; height: 100%; }
.ui-ring__track, .ui-ring__bar { fill: none; stroke-width: 11; }
.ui-ring__track { stroke: var(--ui-surface-2); }
.ui-ring__bar { stroke: var(--ui-chart); }
.ui-ring__text { position: absolute; font-size: var(--ui-text-2xl); color: var(--ui-ink); }
</style>
