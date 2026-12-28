<script setup lang="ts" generic="Item extends Keyed">
// BoardColumn: one column of a Board: its name with the count, its cards in a box that scrolls by
// itself, a new card in place, and, folded, a strip that still takes what is dropped on it.
import { computed, nextTick, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Badge from '../../Badge/Badge.vue'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import Skeleton from '../../Skeleton/Skeleton.vue'
import BoardCard from './BoardCard.vue'
import BoardNew from './BoardNew.vue'
import type { BoardColumn, Entry, Keyed } from './board'
import type { BoardContext } from './context'
import type { NewCard } from './newcards'
import { useChanged } from '../../changed'

const props = defineProps<{
  column: BoardColumn
  /** What is drawn: cards, and the gap where one would land. */
  entries: Entry<Item>[]
  /** All that stand here, the ones not drawn and the one just aimed here included. */
  cards: Item[]
  /** Written, and not answered yet; the newest first. */
  coming: readonly NewCard[]
  /** So many are behind "Show more". */
  hidden: number
  folded: boolean
  /** A card would land here. */
  aimed: boolean
  loading: boolean
  /** One column at a time: its name stands above the board, and it cannot be folded. */
  single: boolean
  /** So many shapes of cards stand here while it loads. */
  shapes: number
  board: BoardContext<Item>
}>()
const emit = defineEmits<{ fold: []; more: [] }>()
const slots = defineSlots<{
  card?: (props: { item: Item; column: BoardColumn }) => unknown
  actions?: (props: { column: BoardColumn }) => unknown
  empty?: (props: { column: BoardColumn }) => unknown
}>()

const { t } = useI18n()
const id = computed(() => `${props.board.uid}-${props.column.key}`)
const count = computed(() => props.cards.length + props.coming.length)
const over = computed(() => props.column.limit !== undefined && count.value > props.column.limit)
const figure = computed(() => (props.column.limit === undefined ? String(count.value) : `${count.value}/${props.column.limit}`))
const said = computed(() => {
  const { limit } = props.column
  if (limit === undefined) return t('ui.cardCount', { n: count.value }, count.value)
  return over.value ? t('ui.cardCountOver', { n: count.value, limit }) : t('ui.cardCountLimit', { n: count.value, limit })
})
const sum = computed(() => (props.loading || count.value === 0 ? undefined : props.board.sumOf(props.cards, props.column)))
/** Folded, the count is all that shows of a card put here. */
const { changed } = useChanged(count)

const root = ref<HTMLElement | null>(null)
/** The pressed button goes with what it did: the focus goes to the one that takes it back. */
async function fold(): Promise<void> {
  emit('fold')
  await nextTick()
  root.value?.querySelector<HTMLElement>('[data-board-fold]')?.focus()
}
/** The focus goes to the first card that came. */
async function showMore(): Promise<void> {
  const last = root.value?.querySelectorAll('[data-board-card]').length ?? 0
  emit('more')
  await nextTick()
  const came = root.value?.querySelectorAll('[data-board-card]')[last]
  came?.querySelector<HTMLElement>('[data-board-open], [data-board-grip]')?.focus({ preventScroll: true })
}

const making = ref(false)
const plus = ref<InstanceType<typeof Button> | null>(null)
function closeNew(back: boolean): void {
  making.value = false
  if (back) (plus.value?.$el as HTMLElement | undefined)?.focus()
}
const makes = computed(() => t('ui.newCardIn', { what: props.board.createLabel.value, column: props.column.label }))
</script>

<template>
  <div ref="root" class="ui-board__column" :data-board-column="column.key" :data-folded="folded || undefined" :data-aimed="aimed || undefined" :data-single="single || undefined">
    <button v-if="folded" type="button" class="ui-board__strip" aria-expanded="false" data-board-fold @click="fold">
      <Icon name="chevrons-right" size="sm" class="ui-board__fold" />
      <span v-if="!loading" class="ui-board__count" :class="{ 'ui-changed': changed }"><span aria-hidden="true">{{ figure }}</span></span>
      <span class="ui-board__label">{{ column.label }}</span>
      <span v-if="!loading" class="ui-visually-hidden">, {{ said }}</span>
    </button>
    <template v-else>
      <h3 v-if="single" :id="id" class="ui-visually-hidden">{{ column.label }}</h3>
      <div v-if="!single || sum || board.create.value || slots.actions" class="ui-board__header">
        <div class="ui-board__says">
          <h3 v-if="!single" class="ui-board__title">
            <button type="button" class="ui-board__heading" aria-expanded="true" data-board-fold @click="fold">
              <span class="ui-board__line">
                <span :id="id" class="ui-board__label">{{ column.label }}</span>
                <span class="ui-board__swap">
                  <template v-if="!loading">
                    <Badge v-if="over" size="sm" variant="warning" aria-hidden="true">{{ figure }}</Badge>
                    <span v-else class="ui-board__count" aria-hidden="true">{{ figure }}</span>
                  </template>
                  <Icon name="chevrons-left" size="sm" class="ui-board__fold" />
                </span>
              </span>
              <span v-if="!loading" class="ui-visually-hidden">, {{ said }}</span>
            </button>
          </h3>
          <span v-if="sum" class="ui-board__sum">{{ sum }}</span>
        </div>
        <Button v-if="board.create.value" ref="plus" variant="ghost" size="sm" :label="makes" :aria-expanded="making" data-board-new @click="making = !making"><template #icon><Icon name="plus" /></template></Button>
        <slot name="actions" :column="column" />
      </div>
      <BoardNew v-if="making && board.create.value" :label="makes" :placeholder="board.createLabel.value" :create="(title) => board.create.value!(title, column)" @close="closeNew" />
      <div class="ui-board__scroll ui-fade-end" data-board-scroll>
        <ol class="ui-board__cards" :aria-labelledby="id" :aria-busy="loading || undefined">
          <template v-if="loading">
            <li v-for="n in shapes" :key="n" class="ui-board__shape" aria-hidden="true"><Skeleton :lines="2" /></li>
          </template>
          <li v-for="made in coming" :key="`new ${made.id}`" class="ui-board__shape ui-board__coming"><span>{{ made.title }}</span><Icon name="loader-circle" size="sm" busy /></li>
          <template v-for="entry in loading ? [] : entries" :key="entry.kind === 'card' ? entry.item.id : 'gap'">
            <li v-if="entry.kind === 'placeholder'" class="ui-board__gap" :style="{ height: `${board.drag.lift.value?.size.height ?? 0}px` }" aria-hidden="true" />
            <BoardCard v-else-if="slots.card" :item="entry.item" :board="board">
              <template #default="scope"><slot name="card" :item="scope.item" :column="column" /></template>
            </BoardCard>
            <!-- Apart, not a slot that may be there: that would draw two hundred cards anew at every step of a drag. -->
            <BoardCard v-else :item="entry.item" :board="board" />
          </template>
          <li v-if="!loading && count === 0" class="ui-board__empty"><slot name="empty" :column="column">{{ t('ui.noCards') }}</slot></li>
        </ol>
        <Button v-if="hidden > 0" variant="ghost" size="sm" block class="ui-board__more" @click="showMore">{{ t('ui.showMore', { n: hidden }) }}</Button>
      </div>
    </template>
  </div>
</template>

<style src="./column.css" scoped></style>
