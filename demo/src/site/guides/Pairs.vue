<script setup lang="ts">
// The colours of a look as they are met: one on the other, with words from an application, light and
// dark beside each other and the measured ratio in the same ink. Drawn from the values of the
// tokens, so both themes stand here whatever the page is in.
import { computed } from 'vue'
import { contrast, resolve, type Scheme } from '../../../../scripts/contrast-core'
import { css } from './presets'
import TokenName from './TokenName.vue'

const props = defineProps<{ tokens: Map<string, string> }>()

const groups = [
  { title: 'To read', pairs: [
    { words: 'Orders waiting for payment', fg: '--ui-ink', bg: '--ui-bg' },
    { words: 'Twelve customers, three of them new', fg: '--ui-ink-2', bg: '--ui-surface' },
    { words: 'Changed on 14.01.2027 at 09:12', fg: '--ui-muted', bg: '--ui-surface' },
    { words: 'Show all customers', fg: '--ui-accent', bg: '--ui-bg' },
  ] },
  { title: 'To press and to choose', pairs: [
    { words: 'Create order', fg: '--ui-on-primary', bg: '--ui-primary' },
    { words: 'Delete customer', fg: '--ui-on-danger-fill', bg: '--ui-danger-fill' },
    { words: 'Hotel Seeblick, under the pointer', fg: '--ui-ink', bg: '--ui-surface-2' },
    { words: 'Café Morgenrot, chosen', fg: '--ui-on-selected', bg: '--ui-selected' },
  ] },
  { title: 'States', pairs: [
    { words: 'Overdue since 12.12.', fg: '--ui-on-danger-soft', bg: '--ui-danger-soft' },
    { words: 'Stock ends on Friday', fg: '--ui-on-warning-soft', bg: '--ui-warning-soft' },
    { words: 'Being packed', fg: '--ui-on-info-soft', bg: '--ui-info-soft' },
    { words: 'Paid', fg: '--ui-on-success-soft', bg: '--ui-success-soft' },
  ] },
  { title: 'The frame around it', pairs: [
    { words: 'Overview, where you are', fg: '--ui-on-nav-current', bg: '--ui-nav-current' },
    { words: 'Customers', fg: '--ui-on-nav', bg: '--ui-nav' },
    { words: 'Ostermoor Coffee', fg: '--ui-on-chrome', bg: '--ui-chrome' },
    { words: 'Order, customer, total', fg: '--ui-on-table-head', bg: '--ui-table-head' },
  ] },
] as const
const schemes: readonly Scheme[] = ['light', 'dark']

const rows = computed(() => groups.map(({ title, pairs }) => ({ title, pairs: pairs.map((pair) => ({ ...pair, cells: schemes.map((scheme) => {
  const surface = resolve(props.tokens, '--ui-surface', scheme, [255, 255, 255])
  const ground = resolve(props.tokens, pair.bg, scheme, surface)
  const ink = resolve(props.tokens, pair.fg, scheme, ground)
  const ratio = contrast(ink, ground)
  return { scheme, ink: css(ink), ground: css(ground), ratio: ratio.toFixed(1), line: css(resolve(props.tokens, '--ui-border', scheme, surface)), short: ratio < 4.5 }
}) })) })))
const marks = computed(() => schemes.map((scheme) => {
  const surface = resolve(props.tokens, '--ui-surface', scheme, [255, 255, 255])
  return { scheme, surface: css(surface), ink: css(resolve(props.tokens, '--ui-ink-2', scheme, surface)), line: css(resolve(props.tokens, '--ui-border', scheme, surface)), bars: [1, 2, 3, 4, 5, 6].map((slot) => {
    const fill = resolve(props.tokens, `--ui-chart-${slot}`, scheme, surface)
    return { slot, fill: css(fill), ratio: contrast(fill, surface).toFixed(1) }
  }) }
}))
const heights = [100, 82, 71, 58, 49, 37]
</script>

<template>
  <div class="pairs">
    <div class="heads" aria-hidden="true"><span>Light</span><span>Dark</span></div>
    <section v-for="group in rows" :key="group.title">
      <h3>{{ group.title }}</h3>
      <ul>
        <li v-for="pair in group.pairs" :key="pair.words">
          <p v-for="cell in pair.cells" :key="cell.scheme" class="cell" :style="{ background: cell.ground, color: cell.ink, borderColor: cell.line }">
            <span class="ui-visually-hidden">{{ cell.scheme }}: </span><span>{{ pair.words }}</span><b :data-short="cell.short || undefined">{{ cell.ratio }}</b>
          </p>
          <p class="names"><TokenName :name="pair.fg" /><TokenName :name="pair.bg" /></p>
        </li>
      </ul>
    </section>
    <section>
      <h3>Six series of a chart, in this order</h3>
      <div class="charts">
        <ul v-for="theme in marks" :key="theme.scheme" class="chart" :aria-label="theme.scheme" :style="{ background: theme.surface, color: theme.ink, borderColor: theme.line }">
          <li v-for="(bar, index) in theme.bars" :key="bar.slot"><span :style="{ background: bar.fill, height: `${heights[index]}%` }" />{{ bar.ratio }}</li>
        </ul>
        <p class="names"><TokenName name="--ui-chart-1" /><span class="to">to <TokenName name="--ui-chart-6" /></span></p>
      </div>
    </section>
  </div>
</template>

<style scoped>
.pairs { display: grid; gap: var(--ui-space-5); }
.heads, li:has(> .cell), .charts { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 13rem; gap: var(--ui-space-2) var(--ui-space-3); }
.heads { color: var(--ui-muted); font-size: var(--ui-text-sm); margin-block-end: calc(-1 * var(--ui-space-4)); }
h3 { margin-block-end: var(--ui-space-2); font-size: var(--ui-text-md); }
ul { display: grid; gap: var(--ui-space-2); margin: 0; padding: 0; list-style: none; }
.cell { display: flex; align-items: center; justify-content: space-between; gap: var(--ui-space-3); min-height: 2.75rem; padding: var(--ui-space-2) var(--ui-space-3); border: var(--ui-border-width) solid; border-radius: var(--ui-radius-control); font-size: var(--ui-text-sm); }
b { flex: none; font-weight: var(--ui-weight-semibold); }
b[data-short] { text-decoration: underline wavy; text-underline-offset: 0.25em; }
.names { display: grid; align-content: center; }
.names :deep(.token) { min-height: 1.25rem; font-size: var(--ui-text-xs); }
.to { color: var(--ui-muted); font-size: var(--ui-text-xs); }
.chart { grid-template-columns: repeat(6, minmax(0, 1fr)); gap: var(--ui-space-3); padding: var(--ui-space-4) var(--ui-space-4) var(--ui-space-2); border: var(--ui-border-width) solid; border-radius: var(--ui-radius-control); }
.chart li { display: grid; grid-template-rows: 5rem auto; align-items: end; justify-items: center; gap: var(--ui-space-1); font-size: var(--ui-text-xs); }
.chart span { width: 100%; }
@media (max-width: 48rem) {
  .heads, li:has(> .cell), .charts { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
  .names { grid-column: 1 / -1; grid-auto-flow: column; justify-content: start; gap: var(--ui-space-4); }
}
</style>
