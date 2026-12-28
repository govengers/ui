<script setup lang="ts">
// BoardJump: the names of the columns in a row above a narrow board, where only one of them has room: how
// many cards stand in each, which one is in sight, and the way to another. A card can be dropped on them.
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Badge from '../../Badge/Badge.vue'
import { counted, tally, type BoardColumn } from './board'
import { glide } from './travel'

const props = defineProps<{
  lanes: { column: BoardColumn; count: number; aimed: boolean }[]
  /** What scrolls. */
  strip: HTMLElement | null
  loading: boolean
  /** Not all cards are loaded. */
  partial: boolean
}>()
/** `byKeys`: the focus goes along. */
const emit = defineEmits<{ go: [column: string, byKeys: boolean] }>()

const { t } = useI18n()
const row = ref<HTMLElement | null>(null)
const inSight = ref('')
/** The one that was pressed: at the end of the strip two may be wholly in sight, and it is the one that is meant. */
const chosen = ref('')
const over = ({ limit }: BoardColumn, count: number): boolean => limit !== undefined && count > limit

/** The column whose start is nearest to the start of the strip. */
function look(): void {
  const { strip } = props
  if (!strip) return
  const start = (element: Element): number => {
    const { left, right } = element.getBoundingClientRect()
    return getComputedStyle(strip).direction === 'rtl' ? right : left
  }
  const edge = start(strip)
  const columns = [...strip.querySelectorAll<HTMLElement>('[data-board-column]')]
  const atEnd = Math.abs(strip.scrollLeft) + strip.clientWidth >= strip.scrollWidth - 2 && strip.scrollWidth > strip.clientWidth
  const [from, to] = [strip.getBoundingClientRect().left - 1, strip.getBoundingClientRect().right + 1]
  const whole = (column: Element): boolean => column.getBoundingClientRect().left >= from && column.getBoundingClientRect().right <= to
  const nearest = atEnd ? columns.find((column) => column.dataset['boardColumn'] === chosen.value && whole(column)) ?? columns.at(-1) : columns.reduce<HTMLElement | undefined>((near, column) => (!near || Math.abs(start(column) - edge) < Math.abs(start(near) - edge) ? column : near), undefined)
  inSight.value = nearest?.dataset['boardColumn'] ?? ''
}
const sized = new ResizeObserver(look)
watch(() => props.strip, (now, was) => {
  was?.removeEventListener('scroll', look)
  now?.addEventListener('scroll', look, { passive: true })
  sized.disconnect()
  if (now) sized.observe(now)
  look()
}, { flush: 'post', immediate: true })
onBeforeUnmount(() => {
  sized.disconnect()
  props.strip?.removeEventListener('scroll', look)
})
function go(column: string, event: MouseEvent): void {
  chosen.value = column
  emit('go', column, event.detail === 0)
  // In sight already, nothing scrolls.
  look()
}
// Its name stays in sight, too, without moving the page.
watch(inSight, () => nextTick(() => {
  const here = row.value?.querySelector<HTMLElement>('[aria-current]')
  if (here && row.value) row.value.scrollTo({ left: here.offsetLeft - (row.value.clientWidth - here.offsetWidth) / 2, behavior: glide(here) })
}))
</script>

<template>
  <div ref="row" class="ui-board__jump ui-fade-x" role="group" :aria-label="t('ui.columns')">
    <button v-for="{ column, count, aimed } in lanes" :key="column.key" type="button" class="ui-board__goal" :data-board-jump="column.key" :data-aimed="aimed || undefined" :aria-current="column.key === inSight || undefined" @click="go(column.key, $event)">
      {{ column.label }}<template v-if="!loading"><Badge v-if="over(column, count)" size="sm" variant="warning" class="ui-board__over" aria-hidden="true">{{ tally(count, column, partial) }}</Badge><span v-else class="ui-board__tally" aria-hidden="true">{{ tally(count, column, partial) }}</span><span class="ui-visually-hidden">, {{ counted(t, count, column, partial) }}</span></template>
    </button>
  </div>
</template>

<style scoped>
.ui-board__jump { position: relative; display: none; overflow-x: auto; scrollbar-width: none; }
@container ui-board (max-width: 40rem) {
  .ui-board__jump { display: flex; }
}
.ui-board__goal {
  position: relative;
  isolation: isolate;
  flex: none;
  min-height: var(--ui-touch-min);
  padding-inline: var(--ui-tab-p);
  border: 0;
  background: none;
  color: var(--ui-muted);
  max-width: min(16rem, 75cqi);
  font-size: var(--ui-text-sm);
  overflow-wrap: anywhere;
  text-wrap: balance;
}
/* The mark of the column in sight is that of the Tabs of the look: a line under it, or a plate behind it. */
.ui-board__goal[aria-current] { color: var(--ui-on-tab); }
.ui-board__goal[aria-current]::before { content: ""; position: absolute; z-index: -1; inset: var(--ui-tab-inset) 0; border-block-end: var(--ui-tab-line) solid var(--ui-accent); border-radius: var(--ui-tab-radius); background: var(--ui-tab-ground); box-shadow: var(--ui-tab-shadow); }
.ui-board__goal[aria-current] > .ui-board__tally { color: var(--ui-on-tab-count); }
@media (forced-colors: active) { .ui-board__goal[aria-current]::before { border-block-end-width: max(2px, var(--ui-tab-line)); } }
.ui-board__goal[data-aimed] { background: var(--ui-selected); color: var(--ui-on-selected); }
.ui-board__goal:focus-visible { outline-offset: -2px; }
.ui-board__tally { white-space: nowrap; margin-inline-start: var(--ui-space-1); color: var(--ui-muted); font-size: var(--ui-text-xs); font-weight: var(--ui-weight-normal); }
.ui-board__over { margin-inline-start: var(--ui-space-1); }
</style>
