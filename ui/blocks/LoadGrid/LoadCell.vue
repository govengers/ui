<script setup lang="ts">
// LoadCell: what one row has to do in one period: the sum in figures, and under it a strip to scale. While
// something is held over a period every row says there what it would have with it.
import { computed, inject } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../../Icon/Icon.vue'
import Skeleton from '../../Skeleton/Skeleton.vue'
import { loadKey } from './context'
import { legible, nameless, scaleOf, type Cell, type LoadItem } from './load'
import LoadPiece from './LoadPiece.vue'

const props = defineProps<{
  cell: Cell
  /** Why there is no capacity. */
  away?: string | undefined
  /** Something is over this period: so much would come if it were put here. */
  more?: number | undefined
  /** Something is over this period that may not be put here. */
  barred?: boolean | undefined
  /** It would be put here. */
  target: boolean
  loading: boolean
  /** Of the row: the strips of waiting rows are not all as long. */
  index: number
}>()
const load = inject(loadKey)!
const { t } = useI18n()

const exact = (amount: number): number => Math.round(amount * 1000) / 1000
/** What hangs at the pointer: here is only its place. */
const hand = computed(() => (load.lifted.value?.by === 'pointer' ? load.lifted.value.id : undefined))
/** The things that stand here, and behind them the places of what left. One list, so that a button stays the same element. */
const parts = computed(() => {
  let at = props.cell.load
  return [
    ...props.cell.parts.map((part) => ({ ...part, as: part.comes && hand.value === part.item.id ? 'comes' as const : 'button' as const })),
    ...props.cell.goes.map((item) => {
      const from = at
      at += item.amount
      return { item, at: from, size: item.amount, over: Math.max(0, at - Math.max(from, props.cell.capacity)), comes: false, as: hand.value === item.id ? 'button' as const : 'went' as const }
    }),
  ]
})
/** Only more than the strip is long changes how it is drawn. */
const total = computed(() => Math.max(load.reach.value, parts.value.reduce((sum, part) => sum + part.size, 0) + (props.target ? 0 : props.more ?? 0)))
const scale = computed(() => scaleOf(load.reach.value, props.cell.capacity, total.value))
/** What its number needs of the strip, with its sign; behind the line it stands on hatching and needs a ground, too. In px, as in LoadPiece.css. */
function needs(item: LoadItem): { before: number; behind: number; least: number } {
  const { length } = numberOf(item)
  if (length > 6 || item.amount === 0 || load.strip.value === 0) return { before: 0, behind: 0, least: 0 }
  const [number, sign] = [length <= 3 ? 30 : 55, item.problem !== undefined || !!item.fixed || item.icon !== undefined]
  return { before: (number + (sign ? 20 : 0)) / load.strip.value, behind: (number + (sign ? 34 : 4)) / load.strip.value, least: (length * 7 + (sign ? 24 : 4)) / load.strip.value }
}
const numberOf = ({ number, text, label }: LoadItem): string => number ?? text ?? label
const line = computed(() => scale.value(props.cell.capacity))
const wanted = computed(() => parts.value.map(({ item }) => needs(item)))
const ends = computed(() => legible([0, ...parts.value.map((part) => scale.value(part.at + part.size))], wanted.value, line.value))
const drawn = computed(() => {
  let none = 0
  return parts.value.map((part, nth) => {
    const [from, to] = [ends.value[nth]!, ends.value[nth + 1]!]
    // The share of what is seen of it, which behind the line is not to scale.
    const over = part.over > 0 ? Math.min(1, (to - Math.max(from, line.value)) / Math.max(to - from, 1e-6)) : 0
    const unknown = part.size === 0
    return { ...part, over, unknown, key: `${part.item.id}${part.as === 'button' ? '' : part.as}`, style: { '--at': from, '--size': to - from, ...(unknown ? { '--nth': none++ } : {}) } }
  })
})
/** What it would have with the one in the hand: what fits, and what of it does not. It begins where the last thing ends. */
const would = computed(() => {
  if (props.more === undefined || props.target) return []
  const { load: from, capacity, parts: here } = props.cell
  const [line, to] = [Math.max(from, capacity), from + props.more]
  const end = drawn.value[here.length - 1]?.style
  const pushed = end ? Math.max(0, end['--at'] + end['--size'] - scale.value(from)) : 0
  return [{ from, to: Math.min(line, to), over: false }, { from: line, to, over: true }].filter((part) => part.to > part.from)
    .map(({ from: start, to: stop, over: much }) => ({ over: much, style: { '--at': scale.value(start) + pushed, '--size': scale.value(stop) - scale.value(start) } }))
})

/** The one with nothing behind it: only there a number has room beside its thing. */
const last = computed(() => (would.value.length > 0 ? -1 : drawn.value.length - 1))
/** Where not only the last one is too short for its number, the numbers of all that are stand behind the line, in the order of their boxes. */
const names = computed(() => {
  if (last.value < 0 || parts.value.some(({ size }) => size === 0)) return undefined
  const short = nameless(ends.value, wanted.value, line.value).filter((nth) => parts.value[nth]!.as === 'button')
  const at = Math.max(ends.value.at(-1)!, line.value)
  const text = short.map((nth) => numberOf(parts.value[nth]!.item)).join(', ')
  // About 7 px for a letter, and the gap before them.
  return short.length === 0 || short[0] === last.value || text.length * 7 + 5 > (1 - at) * load.strip.value ? undefined : { short, text, at }
})

const next = computed(() => (props.more === undefined || props.target ? props.cell.load : exact(props.cell.load + props.more)))
const over = computed(() => exact(next.value - props.cell.capacity))
const changes = computed(() => next.value !== props.cell.was)
/** Nobody there: the reason says more than "0 of 0". */
const nobody = computed(() => (props.cell.capacity === 0 ? props.away : undefined))
/**
 * What there is still room for stands in that room. Not while something is held over it: that is drawn there. The
 * number of a short last thing stands there, too, and the room for this is so much less.
 */
const free = computed(() => {
  const { capacity, load: used } = props.cell
  if (used >= capacity || props.more !== undefined || props.target || props.cell.goes.length > 0) return undefined
  // As in LoadPiece.css: too short for its number it has that behind it.
  const end = drawn.value.at(-1)
  const letters = end ? numberOf(end.item).length : 0
  const beside = end && !names.value && letters <= 6 && end.style['--size'] * load.strip.value < (letters <= 3 ? 26 : 54) ? `${letters + 1}ch` : undefined
  return { text: t('ui.loadFree', { n: load.say(exact(capacity - used), true) }), style: { '--at': scale.value(used), '--size': scale.value(capacity) - scale.value(used), paddingInlineStart: beside } }
})
const place = computed(() => load.placeName(props.cell))
const listed = computed(() => [place.value, ...(nobody.value === undefined ? [] : [nobody.value]), t('ui.amountOf', { value: load.say(next.value), limit: load.say(props.cell.capacity, true) }), ...(over.value > 0 ? [t('ui.amountOver', { n: load.say(over.value, true) })] : [])].join(', '))
</script>

<template>
  <td class="ui-load__cell" role="gridcell" :data-load-row="cell.row" :data-load-period="cell.period" :data-over="over > 0 || undefined" :data-target="target || undefined" :data-barred="barred || undefined">
    <div class="ui-load__inner">
      <div class="ui-load__sum">
        <template v-if="!loading && (nobody !== undefined || cell.capacity > 0 || next > 0)">
          <component :is="cell.parts.length > 0 ? 'button' : 'span'" :type="cell.parts.length > 0 ? 'button' : undefined" :tabindex="cell.parts.length > 0 ? -1 : undefined" :aria-haspopup="cell.parts.length > 0 ? 'dialog' : undefined" :aria-label="cell.parts.length > 0 ? listed : undefined" class="ui-load__figures" @click="cell.parts.length > 0 && load.list(cell.row, cell.period, $event.currentTarget as HTMLElement)" :data-quiet="next === 0 || nobody !== undefined || undefined">
            <template v-if="nobody !== undefined">{{ next > 0 ? `${nobody}, ${load.say(next, true)}` : nobody }}</template>
            <template v-else><template v-if="changes">{{ load.say(cell.was) }}<Icon name="arrow-right" size="sm" /></template><span>{{ t('ui.amountOf', { value: load.say(next), limit: load.say(cell.capacity) }) }}</span></template>
          </component>
          <span v-if="over > 0" class="ui-load__over">{{ t('ui.amountOver', { n: load.say(over, true) }) }}</span>
        </template>
      </div>
      <div class="ui-load__strip" :style="{ '--capacity': scale(cell.capacity) }">
        <!-- Pieces and gaps, as things will stand there: one long one looks like room. -->
        <span v-if="loading" class="ui-load__waiting" :style="{ '--n': index % 3 }"><Skeleton shape="rect" height="100%" /><Skeleton shape="rect" height="100%" /></span>
        <template v-else>
          <span class="ui-load__room" aria-hidden="true" />
          <span v-if="free" class="ui-load__free" :style="free.style"><span>{{ free.text }}</span></span>
          <span v-for="part in would" :key="`would-${part.over}`" class="ui-load__would" aria-hidden="true" :data-over="part.over || undefined" :style="part.style" />
          <span v-for="(part, nth) in drawn" :key="part.key" v-memo="[part, nth === last, names]" class="ui-load__place" :data-unknown="part.unknown || undefined" :style="part.style"><LoadPiece :item="part.item" :as="part.as" :over="part.over" :comes="part.comes" :bare="names?.short.includes(nth)" :room="nth === last && !names ? 1 - part.style['--at'] - part.style['--size'] : 0" :free="scale(cell.capacity) - part.style['--at'] - part.style['--size']" /></span>
          <span v-if="names" class="ui-load__names" aria-hidden="true" :style="{ '--at': names.at }">{{ names.text }}</span>
          <span v-if="cell.capacity > 0 || next > 0" class="ui-load__line" aria-hidden="true" />
        </template>
      </div>
    </div>
  </td>
</template>

<style scoped src="./LoadCell.css"></style>
