<script setup lang="ts">
// LoadCell: what one row has to do in one period, as a strip to scale, and the sum of it in figures. While
// something is in the hand every row says what it would have with it.
import { computed, inject } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../../Icon/Icon.vue'
import Skeleton from '../../Skeleton/Skeleton.vue'
import { loadKey } from './context'
import type { Cell } from './load'
import LoadPiece from './LoadPiece.vue'

const props = defineProps<{
  cell: Cell
  away?: string | undefined
  /** Something is over this period: so much would come if it were put here. */
  more?: number | undefined
  /** It would be put here. */
  target: boolean
  /** Longer than its place: only for the loading strips. */
  loading: boolean
  index: number
}>()
const load = inject(loadKey)!
const { t } = useI18n()

const share = (amount: number): number => amount / load.reach.value
/** What hangs at the pointer: here is only its place. */
const hand = computed(() => (load.lifted.value?.by === 'pointer' ? load.lifted.value.id : undefined))
/** The things that stand here, and behind them the places of what left. One list, so that a button stays the same element. */
const drawn = computed(() => {
  let at = props.cell.load
  return [
    ...props.cell.parts.map((part) => ({ ...part, as: part.comes && hand.value === part.item.id ? 'comes' as const : 'button' as const, over: part.over / part.size })),
    ...props.cell.goes.map((item) => {
      const from = at
      at += item.amount
      return { item, at: from, size: item.amount, over: 0, comes: false, as: hand.value === item.id ? 'button' as const : 'went' as const }
    }),
  ]
})
const next = computed(() => (props.more === undefined || props.target ? props.cell.load : Math.round((props.cell.load + props.more) * 1000) / 1000))
const over = computed(() => Math.round((next.value - props.cell.capacity) * 1000) / 1000)
const changes = computed(() => next.value !== props.cell.was)
/** Nothing in it and nobody there: the word in the strip says more than "0 of 0". */
const gone = computed(() => props.cell.capacity === 0 && next.value === 0)
</script>

<template>
  <td class="ui-load__cell" role="gridcell" :data-load-row="cell.row" :data-load-period="cell.period" :data-over="over > 0 || undefined" :data-target="target || undefined">
    <div class="ui-load__inner">
      <div class="ui-load__strip" :style="{ '--capacity': share(cell.capacity) }">
        <template v-if="loading"><span class="ui-load__waiting" :style="{ '--n': index % 4 }"><Skeleton shape="rect" height="100%" /></span></template>
        <template v-else>
          <span class="ui-load__room" aria-hidden="true" />
          <span v-if="more !== undefined && !target" class="ui-load__would" aria-hidden="true" :data-over="over > 0 || undefined" :style="{ '--at': share(cell.load), '--size': share(more) }" />
          <span v-for="part in drawn" :key="`${part.item.id}${part.as === 'button' ? '' : part.as}`" class="ui-load__place" :style="{ '--at': share(part.at), '--size': share(part.size) }"><LoadPiece :item="part.item" :as="part.as" :over="part.over" :comes="part.comes" /></span>
          <span class="ui-load__line" aria-hidden="true" />
          <span v-if="cell.capacity === 0 && away" class="ui-load__away" :style="{ '--at': share(cell.load + (target ? 0 : more ?? 0)) }">{{ away }}</span>
        </template>
      </div>
      <div class="ui-load__sum">
        <template v-if="!loading && !gone">
          <span class="ui-load__figures" :data-quiet="next === 0 || undefined"><template v-if="changes">{{ load.say(cell.was) }}<Icon name="arrow-right" size="sm" /></template><span>{{ t('ui.amountOf', { value: load.say(next), limit: load.say(cell.capacity) }) }}</span></span>
          <span v-if="over > 0" class="ui-load__over">{{ t('ui.amountOver', { n: load.say(over, true) }) }}</span>
        </template>
      </div>
    </div>
  </td>
</template>

<style scoped src="./LoadCell.css"></style>
