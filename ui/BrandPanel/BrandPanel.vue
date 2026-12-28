<script setup lang="ts">
// BrandPanel: a ground in the chrome colours with a drawn pattern, for the free half of a sign-in
// screen or the head of a page. The pattern is decoration (hidden from assistive technology), drawn
// from tokens, so it follows preset and theme without an image.
withDefaults(defineProps<{
  /** ruled: ledger lines; stripes: floor marking; contours: depth lines of a chart; seeds: round shapes. */
  pattern?: 'ruled' | 'stripes' | 'contours' | 'seeds' | 'none' | undefined
}>(), { pattern: 'none' })

const contours = Array.from({ length: 13 }, (_, i) => {
  const y = 90 + i * 30
  const bend = 60 - i * 3
  return `M-20 ${y + 30} C 90 ${y - bend}, 170 ${y + bend}, 260 ${y - 10} S 390 ${y - bend}, 440 ${y + 12}`
})
const seeds: [number, number, number, boolean][] = [
  [320, 110, 74, true], [214, 176, 44, false], [352, 246, 40, false], [262, 292, 62, true],
  [130, 268, 30, true], [366, 366, 56, true], [178, 384, 48, false], [64, 352, 22, false],
]
</script>

<template>
  <div class="ui-brand-panel">
    <svg v-if="pattern !== 'none' && pattern !== 'stripes'" class="ui-brand-panel__pattern" viewBox="0 0 400 480" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <template v-if="pattern === 'ruled'">
        <line v-for="i in 16" :key="i" x1="0" x2="400" :y1="i * 30" :y2="i * 30" class="ui-brand-panel__line" />
        <line v-for="x in [268, 274, 340]" :key="x" :x1="x" :x2="x" y1="0" y2="480" class="ui-brand-panel__line" data-strong />
      </template>
      <template v-else-if="pattern === 'contours'">
        <path v-for="(d, i) in contours" :key="d" :d="d" class="ui-brand-panel__line" :data-strong="i % 4 === 0 || undefined" />
      </template>
      <template v-else>
        <circle v-for="[x, y, r, filled] in seeds" :key="`${x}-${y}`" :cx="x" :cy="y" :r="r" :class="filled ? 'ui-brand-panel__shape' : 'ui-brand-panel__line'" />
      </template>
    </svg>
    <div class="ui-brand-panel__content"><slot /></div>
    <div v-if="pattern === 'stripes'" class="ui-brand-panel__stripes" aria-hidden="true" />
  </div>
</template>

<style scoped>
.ui-brand-panel { position: relative; display: grid; grid-template-rows: minmax(0, 1fr) auto; min-height: 100%; overflow: hidden; background: var(--ui-chrome); color: var(--ui-on-chrome); }
.ui-brand-panel__pattern { position: absolute; inset: 0; width: 100%; height: 100%; }
.ui-brand-panel__content { position: relative; display: flex; flex-direction: column; gap: var(--ui-space-6); padding: var(--ui-space-10); }
/* Mixed with the ground, so the pattern stays quiet behind text: 14 to 34 % of the ink. */
.ui-brand-panel__line { fill: none; stroke: color-mix(in srgb, var(--ui-on-chrome) 16%, var(--ui-chrome)); }
.ui-brand-panel__line[data-strong] { stroke: color-mix(in srgb, var(--ui-on-chrome) 34%, var(--ui-chrome)); }
.ui-brand-panel__shape { fill: color-mix(in srgb, var(--ui-on-chrome) 14%, var(--ui-chrome)); }
/* A band of its own below the content: full-strength marking never runs behind text. */
.ui-brand-panel__stripes { height: var(--ui-space-12); background: repeating-linear-gradient(-55deg, var(--ui-primary) 0 var(--ui-space-6), var(--ui-chrome) var(--ui-space-6) var(--ui-space-12)); }
.ui-brand-panel :deep(a) { color: inherit; }
.ui-brand-panel :deep(:focus-visible) { outline-color: var(--ui-on-chrome); }
</style>
