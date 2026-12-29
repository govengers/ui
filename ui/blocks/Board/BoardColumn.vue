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
import { counted, fill, numbersApart, tally, type BoardColumn, type Entry, type Keyed } from './board'
import type { BoardContext } from './context'
import type { NewCard } from './newcards'
import { useChanged } from '../../changed'
import { useCut } from '../../fit'
import Tooltip from '../../Tooltip/Tooltip.vue'

const props = defineProps<{
  column: BoardColumn
  /** What is drawn: cards, and the gap where one would land. */
  entries: Entry<Item>[]
  /** All that stand here, the ones not drawn and the one just aimed here included. */
  cards: Item[]
  /** Written, and not answered yet or refused; the newest first. */
  coming: readonly NewCard[]
  /** So many it counts: the cards, and the new ones on their way. */
  count: number
  /** So many the next press on "Show more" brings. */
  more: number
  folded: boolean
  /** A card would land here. */
  aimed: boolean
  /** Why the card that is held over it cannot go here. */
  barred?: string | undefined
  loading: boolean
  /** Not all cards are loaded: a column without one says nothing. */
  partial: boolean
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
const filled = computed(() => fill(props.count, props.column))
const figure = computed(() => tally(props.count, props.column, props.partial))
const said = computed(() => counted(t, props.count, props.column, props.partial))
const sum = computed(() => (props.loading || props.count === 0 ? undefined : props.board.sumOf(props.cards, props.column)))
/** Folded, the count is all that shows of a card put here. */
const { changed } = useChanged(() => props.count)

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
  came?.querySelector<HTMLElement>('[data-board-open], [data-board-grip]')?.focus()
}
/** Whether the name is cut: then a tooltip says the whole of it. */
const label = ref<HTMLElement | null>(null)
const cut = useCut(label)

const { fresh } = props.board
const writing = computed(() => fresh.field(props.column.key))
const plus = ref<InstanceType<typeof Button> | null>(null)
const toPlus = (): void => (plus.value?.$el as HTMLElement | undefined)?.focus()
function closeNew(back: boolean): void {
  fresh.close(props.column.key)
  if (back) toPlus()
}
function write(title: string): void {
  const field = writing.value!
  // What was refused is not what stands there now.
  field.problem = undefined
  field.title = title
}
/** The pressed button goes with the card. */
function settleRefused(act: () => unknown): void {
  toPlus()
  void act()
}
/** Put right in its place. Without a word it stays there, and says so. */
function sendAgain(made: NewCard): void {
  if (made.draft?.trim()) settleRefused(() => fresh.send(props.column.key, made))
  else void fresh.send(props.column.key, made)
}
async function endEdit(made: NewCard, back: boolean): Promise<void> {
  fresh.endEdit(props.column.key, made)
  await nextTick()
  if (back) root.value?.querySelector<HTMLElement>(`[data-refused="${made.id}"] button`)?.focus()
}
/** The plus and the field behind it. */
const creates = computed(() => props.board.creates.value && props.column.create !== false)
const makes = computed(() => t('ui.newCardIn', { what: props.board.createLabel.value, column: props.column.label }))
</script>

<template>
  <div ref="root" class="ui-board__column" :data-board-column="column.key" :data-folded="folded || undefined" :data-aimed="aimed || undefined" :data-barred="barred !== undefined || undefined" :data-single="single || undefined">
    <button v-if="folded" type="button" class="ui-board__strip" aria-expanded="false" data-board-fold @click="fold">
      <Icon :name="barred === undefined ? 'chevrons-right' : 'ban'" size="sm" class="ui-board__fold" />
      <span v-if="!loading" class="ui-board__count" :class="{ 'ui-changed': changed }"><Badge v-if="filled" size="sm" :variant="filled === 'over' ? 'warning' : 'neutral'" aria-hidden="true">{{ figure }}</Badge><span v-else aria-hidden="true">{{ figure }}</span></span>
      <span class="ui-board__label">{{ column.label }}</span>
      <span v-if="!loading" class="ui-visually-hidden">, {{ said }}</span>
    </button>
    <template v-else>
      <h3 v-if="single" :id="id" class="ui-visually-hidden" tabindex="-1" data-board-title>{{ column.label }}</h3>
      <div v-if="!single || sum || creates || slots.actions" class="ui-board__header">
        <div class="ui-board__says">
          <h3 v-if="!single" class="ui-board__title">
            <button type="button" class="ui-board__heading" aria-expanded="true" data-board-fold @click="fold">
              <span class="ui-board__line">
                <span :id="id" ref="label" class="ui-board__label">{{ column.label }}</span>
                <span class="ui-board__swap">
                  <template v-if="!loading">
                    <Badge v-if="filled" size="sm" :variant="filled === 'over' ? 'warning' : 'neutral'" aria-hidden="true">{{ figure }}</Badge>
                    <span v-else class="ui-board__count" aria-hidden="true">{{ figure }}</span>
                  </template>
                  <Icon name="chevrons-left" size="sm" class="ui-board__fold" />
                </span>
              </span>
              <span v-if="!loading" class="ui-visually-hidden">, {{ said }}</span>
              <Tooltip v-if="cut" :text="column.label" kind="label" />
            </button>
          </h3>
          <span v-if="sum" class="ui-board__sum">{{ sum }}</span>
        </div>
        <Button v-if="creates" ref="plus" variant="ghost" size="sm" :label="makes" :disabled="loading" :aria-expanded="writing?.open ?? false" data-board-new @click="writing?.open ? fresh.close(column.key) : fresh.open(column.key)"><template #icon><Icon name="plus" /></template></Button>
        <slot name="actions" :column="column" />
      </div>
      <BoardNew v-if="writing?.open && creates" :model-value="writing.title" :problem="writing.problem" :label="makes" :placeholder="board.createLabel.value" @update:model-value="write" @add="fresh.add(column.key)" @close="closeNew" />
      <p v-if="barred !== undefined" class="ui-board__bar"><Icon name="ban" size="sm" />{{ barred }}</p>
      <div class="ui-board__scroll ui-fade-end" data-board-scroll>
        <ol class="ui-board__cards" :aria-labelledby="id" :aria-busy="loading || undefined">
          <template v-if="loading">
            <li v-for="n in shapes" :key="n" class="ui-board__shape ui-board__blank" aria-hidden="true"><Skeleton :lines="2" /></li>
          </template>
          <template v-for="made in coming" :key="`new ${made.id}`">
            <li v-if="made.problem === undefined" class="ui-board__shape ui-board__coming" :data-numbered="board.numbered.value || undefined"><span>{{ made.title }}</span><Icon name="loader-circle" size="sm" busy /></li>
            <li v-else class="ui-board__shape ui-board__refused" :data-refused="made.id">
              <p v-if="made.draft === undefined">{{ made.title }}</p>
              <p class="ui-board__why"><Icon name="triangle-exclamation-point" size="sm" /><span><span v-for="(part, at) in numbersApart(made.problem)" :key="at" :class="{ 'ui-board__code': at % 2 === 1 }">{{ part }}</span></span></p>
              <BoardNew v-if="made.draft !== undefined" :model-value="made.draft" :label="t('ui.cardEditOf', { card: made.title })" :placeholder="board.createLabel.value" @update:model-value="fresh.edit(column.key, made, $event)" @add="sendAgain(made)" @close="endEdit(made, $event)" />
              <div v-else>
                <Button v-if="made.temporary" size="sm" @click="settleRefused(() => fresh.again(column.key, made))">{{ t('ui.retry') }}</Button>
                <Button size="sm" @click="fresh.edit(column.key, made)">{{ t('ui.cardEdit') }}</Button>
                <Button size="sm" @click="settleRefused(() => fresh.discard(column.key, made))">{{ t('ui.discard') }}</Button>
              </div>
            </li>
          </template>
          <template v-for="entry in loading ? [] : entries" :key="entry.kind === 'card' ? entry.item.id : 'gap'">
            <li v-if="entry.kind === 'placeholder'" class="ui-board__gap" :style="{ height: `${board.drag.lift.value?.size.height ?? 0}px` }" aria-hidden="true" />
            <BoardCard v-else-if="slots.card" :item="entry.item" :board="board">
              <template #default="scope"><slot name="card" :item="scope.item" :column="column" /></template>
            </BoardCard>
            <!-- Apart, not a slot that may be there: that would draw two hundred cards anew at every step of a drag. -->
            <BoardCard v-else :item="entry.item" :board="board" />
          </template>
          <li v-if="!loading && !partial && count === 0 && coming.length === 0" class="ui-board__empty"><slot name="empty" :column="column">{{ t('ui.noCards') }}</slot></li>
        </ol>
      </div>
      <!-- Under what scrolls: that there are more is seen without scrolling to the end. -->
      <Button v-if="more > 0" variant="ghost" size="sm" block class="ui-board__more" @click="showMore">{{ t('ui.showMore', { n: more }) }}</Button>
    </template>
  </div>
</template>

<style src="./column.css" scoped></style>
