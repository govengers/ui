<script setup lang="ts">
// The way to a day far away: the twelve months of a year, and from its title twelve years. It lies over
// the days and takes their room, so the panel around it keeps its size.
import { computed, nextTick, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import Icon from '../Icon/Icon.vue'
import { formatDay, monthNames, type Day } from '../dates'
import { monthOfDay, type Month } from './calendar'

const props = defineProps<{
  /** The month that is being changed. */
  month: Month
  today: Day
  min?: Day | undefined
  max?: Day | undefined
  /** Two months stand beside each other. */
  wide: boolean
}>()
const emit = defineEmits<{ choose: [month: Month]; close: [] }>()

const { t, locale } = useI18n()
const root = ref<HTMLElement | null>(null)
const level = ref<'months' | 'years'>('months')
const year = ref(Number(props.month.slice(0, 4)))
const at = ref(Number(props.month.slice(5)) - 1)

const twelve = computed(() => year.value - (((year.value - 4) % 12) + 12) % 12)
const outside = (from: Month, to: Month): boolean => Boolean((props.min && to < monthOfDay(props.min)) || (props.max && from > monthOfDay(props.max)))
const cells = computed(() => level.value === 'months'
  ? monthNames(locale.value, 'short').map((text, index) => {
      const month = `${year.value}-${String(index + 1).padStart(2, '0')}`
      return { key: month, text, label: formatDay(`${month}-01`, locale.value, { month: 'long', year: 'numeric' }), chosen: month === props.month, today: month === monthOfDay(props.today), off: outside(month, month) }
    })
  : Array.from({ length: 12 }, (_, index) => {
      const each = String(twelve.value + index)
      return { key: each, text: each, label: each, chosen: each === props.month.slice(0, 4), today: each === props.today.slice(0, 4), off: outside(`${each}-01`, `${each}-12`) }
    }))
const columns = computed(() => (props.wide ? 4 : 3))

/** Whether the year, or the twelve years, that many pages further have a day that can be chosen. */
function reaches(pages: number): boolean {
  const [from, to] = level.value === 'months' ? [year.value + pages, year.value + pages] : [twelve.value + 12 * pages, twelve.value + 12 * pages + 11]
  return to >= 1000 && from <= 9999 && !outside(`${from}-01`, `${to}-12`)
}
function step(pages: number): boolean {
  if (!reaches(pages)) return false
  year.value += pages * (level.value === 'months' ? 1 : 12)
  return true
}
async function focus(index: number): Promise<void> {
  at.value = index
  await nextTick()
  root.value?.querySelectorAll<HTMLElement>('[data-key]')[index]?.focus()
}
function press(key: string, index: number): void {
  if (cells.value[index]?.off) return
  if (level.value === 'months') return emit('choose', key)
  year.value = Number(key)
  level.value = 'months'
  void focus(Number(props.month.slice(5)) - 1)
}
function up(): void {
  level.value = 'years'
  void focus(year.value - twelve.value)
}
function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    return emit('close')
  }
  if (!(event.target as Element).closest('[data-key]')) return
  if (event.key === 'PageUp' || event.key === 'PageDown') step(event.key === 'PageUp' ? -1 : 1)
  const side = getComputedStyle(event.currentTarget as Element).direction === 'rtl' ? -1 : 1
  const by: Record<string, number> = { ArrowRight: side, ArrowLeft: -side, ArrowDown: columns.value, ArrowUp: -columns.value, Home: -at.value, End: 11 - at.value, PageUp: 0, PageDown: 0 }
  const move = by[event.key]
  if (move === undefined) return
  event.preventDefault()
  // Past an edge the year before or after goes on.
  const next = at.value + move
  if ((next < 0 || next > 11) && !step(next < 0 ? -1 : 1)) return
  void focus((next + 12) % 12)
}
const label = computed(() => (level.value === 'months' ? [t('ui.previousYear'), t('ui.nextYear')] : [t('ui.earlierYears'), t('ui.laterYears')]))
</script>

<template>
  <div ref="root" class="ui-calendar__years" role="group" :aria-label="level === 'months' ? t('ui.chooseMonth') : t('ui.chooseYear')" @keydown="onKeydown">
    <div class="ui-calendar__head">
      <button v-if="level === 'months'" type="button" class="ui-calendar__up" @click="up">{{ year }}<Icon name="chevron-down" size="sm" /></button>
      <span v-else class="ui-calendar__span">{{ twelve }} – {{ twelve + 11 }}</span>
      <Button size="sm" variant="ghost" :label="label[0]" :disabled="!reaches(-1)" @click="step(-1)"><template #icon><Icon name="chevron-left" class="ui-calendar__arrow" /></template></Button>
      <Button size="sm" variant="ghost" :label="label[1]" :disabled="!reaches(1)" @click="step(1)"><template #icon><Icon name="chevron-right" class="ui-calendar__arrow" /></template></Button>
    </div>
    <div class="ui-calendar__cells" :style="{ '--_columns': columns }">
      <button
        v-for="(cell, index) in cells"
        :key="cell.key"
        type="button"
        class="ui-calendar__cell"
        :data-key="cell.key"
        :data-chosen="cell.chosen || undefined"
        :data-today="cell.today || undefined"
        :tabindex="index === at ? 0 : -1"
        :aria-label="cell.label"
        :aria-current="cell.chosen || undefined"
        :aria-disabled="cell.off || undefined"
        @click="press(cell.key, index)"
      ><span class="ui-calendar__name">{{ cell.text }}</span></button>
    </div>
  </div>
</template>

<style scoped>
.ui-calendar__years { position: absolute; inset: 0; z-index: 1; display: flex; flex-direction: column; animation: ui-calendar-near var(--ui-duration) var(--ui-ease-out) backwards; }
@keyframes ui-calendar-near { from { opacity: 0; scale: var(--ui-scale-in); } }
.ui-calendar__head { display: flex; align-items: center; min-height: var(--ui-control-h-sm); }
.ui-calendar__head > :first-child { margin-inline-end: auto; }
.ui-calendar__span { padding-inline: var(--ui-space-2); font-weight: var(--ui-weight-semibold); }
/* As the title of a month in Calendar. */
.ui-calendar__up { display: inline-flex; align-items: center; align-self: stretch; gap: var(--ui-space-1); padding: 0 var(--ui-space-2); background: none; border: 0; border-radius: var(--ui-radius-control); font-weight: var(--ui-weight-semibold); }
.ui-calendar__up .ui-icon { color: var(--ui-muted); }
@media (hover: hover) {
  .ui-calendar__up:hover { background: var(--ui-surface-2); }
}
[dir="rtl"] .ui-calendar__arrow { scale: -1 1; }
.ui-calendar__cells { display: grid; flex: 1; grid-template-columns: repeat(var(--_columns), minmax(0, 1fr)); gap: var(--ui-space-1); padding-block-start: var(--ui-space-2); }
/* The whole cell can be pressed; what is drawn in it is as high as a day, or December is a slab of colour. */
.ui-calendar__cell { display: grid; align-items: center; min-height: var(--ui-control-h-sm); padding: 0; background: none; border: 0; color: var(--ui-ink); font-size: var(--ui-text-sm); }
.ui-calendar__name { display: grid; place-items: center; height: min(var(--_cell), 100%); border: var(--ui-border-width) solid transparent; border-radius: var(--ui-radius-control); }
.ui-calendar__cell[data-today] > .ui-calendar__name { border-color: var(--ui-accent); font-weight: var(--ui-weight-semibold); }
.ui-calendar__cell[aria-disabled] { color: var(--_closed); cursor: not-allowed; }
.ui-calendar__cell[data-chosen] > .ui-calendar__name { background: var(--ui-primary); border-color: transparent; color: var(--ui-on-primary); font-weight: var(--ui-weight-semibold); }
@media (hover: hover) {
  .ui-calendar__cell:hover:not([data-chosen], [aria-disabled]) > .ui-calendar__name { background: var(--ui-surface-3); }
}
.ui-calendar__cell:focus-visible { outline: none; }
.ui-calendar__cell:focus-visible > .ui-calendar__name { outline: 2px solid var(--ui-focus); outline-offset: 1px; }
@media (forced-colors: active) {
  .ui-calendar__name { border-color: Canvas; }
  .ui-calendar__cell[data-today] > .ui-calendar__name { border-color: CanvasText; }
  .ui-calendar__cell[aria-disabled] { color: GrayText; }
  .ui-calendar__cell[data-chosen] > .ui-calendar__name { background: Highlight; color: HighlightText; forced-color-adjust: none; }
}
</style>
