<script setup lang="ts">
// ColumnsList: the columns of a table to tick and to put in order, in the panel of ColumnsPicker or on a
// page of the sheet. Ticking changes the table behind it at once.
import { computed, ref, shallowRef, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import Checkbox from '../../Checkbox/Checkbox.vue'
import { inOrder, useDrag, withGap } from '../../drag'
import type { Order } from '../../FilterBar/bar'
import { inSentence } from '../../format'
import Icon from '../../Icon/Icon.vue'
import Input from '../../Input/Input.vue'
import { matchOptions, moveActive } from '../../listbox'
import Menu, { type MenuItem } from '../../Menu/Menu.vue'
import { orderWords, type TableColumn } from '../../Table/table'
import { pinned, type ColumnChoice } from './columns'

const props = defineProps<{ choice: ColumnChoice; order?: Order | null | undefined; absent: readonly string[] }>()
const { t, locale } = useI18n()
const id = useId()

// ---- to tick ----
const all = computed(() => props.choice.all.value.map((column) => ({ ...column, id: column.key })))
/** Wanted, but the table is too narrow for it now. A tick brings it all the same. */
const squeezed = (key: string): boolean => props.absent.includes(key) && props.choice.isOn(key)
/** What stands in the table: the boxes say what is seen behind them. */
const on = computed(() => all.value.filter(({ key }) => props.choice.isOn(key) && !props.absent.includes(key)).map(({ key }) => key))
/** The last one stays: a table without columns shows nothing at all. */
const fixed = (key: string, required: boolean | undefined): boolean => Boolean(required) || (on.value.length === 1 && on.value[0] === key)

/** So many are found by looking. */
const many = 12
const text = ref('')
const found = computed(() => (text.value.trim() ? matchOptions(all.value, text.value) : all.value))

// ---- to put in order ----
const start = computed(() => pinned(all.value))
const free = computed(() => all.value.slice(start.value))
const drag = useDrag({
  ...inOrder(() => free.value.map(({ key }) => key)),
  drop: ({ ids, spot }) => props.choice.move(ids[0]!, start.value + spot),
  name: ([key]) => all.value.find((column) => column.key === key)?.label ?? '',
  where: (spot) => t('ui.dragPosition', { n: start.value + spot + 1, total: all.value.length }),
})
const rows = computed(() => {
  if (text.value.trim()) return found.value.map((item) => ({ kind: 'item' as const, item, hidden: false }))
  const lift = drag.lift.value
  return [...all.value.slice(0, start.value).map((item) => ({ kind: 'item' as const, item, hidden: false })), ...withGap(free.value, lift, lift?.spot, free.value.filter(({ key }) => lift?.ids.includes(key)))]
})
const movable = (key: string): boolean => !text.value.trim() && free.value.length > 1 && free.value.some((column) => column.key === key)
function step(key: string, by: number): void {
  if (!movable(key)) return
  const at = free.value.findIndex((column) => column.key === key)
  const to = Math.min(free.value.length - 1, Math.max(0, at + by))
  if (at >= 0 && to !== at) drag.move(key, to)
}
const waysOf = (key: string): MenuItem[] => {
  const at = free.value.findIndex((column) => column.key === key)
  const last = free.value.length - 1
  return [
    { label: t('ui.moveUp'), icon: 'arrow-up', keys: 'alt+arrowup', disabled: at === 0, run: () => step(key, -1) },
    { label: t('ui.moveDown'), icon: 'arrow-down', keys: 'alt+arrowdown', disabled: at === last, run: () => step(key, 1) },
    { label: t('ui.moveFirst'), disabled: at === 0, run: () => step(key, -last) },
    { label: t('ui.moveLast'), disabled: at === last, run: () => step(key, last) },
  ]
}

// ---- keys: the arrows go through the boxes, with Alt the column goes along ----
const list = ref<HTMLElement | null>(null)
function onKeydown(event: KeyboardEvent): void {
  const target = event.target as HTMLElement
  if (target.closest('[popover] [popover], [role="menu"]')) return
  const key = target.closest<HTMLElement>('[data-column]')?.dataset['column']
  if (key && event.altKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
    event.preventDefault()
    const box = target.matches('input') ? list.value : null
    step(key, event.key === 'ArrowUp' ? -1 : 1)
    // The word is the drag's, the focus stays with the box.
    if (box) requestAnimationFrame(() => box.querySelector<HTMLElement>(`[data-column="${CSS.escape(key)}"] input`)?.focus())
    return
  }
  const boxes = [...list.value?.querySelectorAll<HTMLElement>('input:enabled') ?? []]
  const next = moveActive(boxes.indexOf(target), boxes.length, event.key)
  if (next === undefined || event.altKey || !target.matches('[type="checkbox"]')) return
  event.preventDefault()
  boxes[next]?.focus()
}
/** Tab leads from a box to its own grip: with all of them in its way the last box would be twenty presses away. */
const at = ref<string>()
const enter = (event: FocusEvent): void => { at.value = (event.target as HTMLElement).closest<HTMLElement>('[data-column]')?.dataset['column'] }

/** "The list is in this order: newest first". */
function sorted(column: { key: string; label: string }): string {
  const [up, down] = orderWords(column as TableColumn, t)
  return `${t('ui.orderedByThis')}: ${inSentence(props.order!.direction === 'asc' ? up : down, locale.value)}`
}
// Reset throws away what somebody has put together: until something else is changed it can be taken back.
const undo = shallowRef<() => void>()
watch(props.choice.changed, (changed) => { if (changed) undo.value = undefined })
function reset(): void {
  if (undo.value) undo.value()
  else undo.value = props.choice.reset()
}
const number = (n: number): string => new Intl.NumberFormat(locale.value).format(n)
</script>

<template>
  <div class="ui-columns-list">
    <Input v-if="all.length > many" v-model="text" type="search" size="sm" :placeholder="t('ui.search')" :aria-label="t('ui.searchIn', { name: t('ui.columns') })" />
    <div ref="list" class="ui-columns-list__rows" role="group" :aria-label="t('ui.columns')" :aria-describedby="`${id}-keys`" @keydown="onKeydown" @focusin="enter">
      <TransitionGroup name="ui-list">
        <template v-for="entry in rows" :key="entry.kind === 'gap' ? 'gap' : entry.item.key">
          <div v-if="entry.kind === 'gap'" class="ui-columns-list__gap" :style="{ height: `${drag.lift.value?.size.height}px` }" />
          <div v-else class="ui-columns-list__row" :data-column="entry.item.key" v-bind="movable(entry.item.key) ? drag.item(entry.item.key) : {}">
            <Checkbox size="sm" class="ui-columns-list__box" :label="entry.item.label" :model-value="on.includes(entry.item.key)" :disabled="fixed(entry.item.key, entry.item.required)" @update:model-value="choice.set(entry.item.key, Boolean($event))" />
            <span v-if="squeezed(entry.item.key)" class="ui-columns-list__squeezed">{{ t('ui.columnNoRoom') }}</span>
            <!-- Also of a column that is hidden: what the rows are in the order of has no head to say it then. -->
            <Icon v-if="order?.key === entry.item.key" :name="order.direction === 'asc' ? 'arrow-up' : 'arrow-down'" size="sm" :label="sorted(entry.item)" class="ui-columns-list__order" />
            <Menu v-if="movable(entry.item.key)" :items="waysOf(entry.item.key)" :label="t('ui.moveCard', { card: entry.item.label })">
              <template #trigger="{ toggle, expanded }">
                <button type="button" class="ui-columns-list__grip" :tabindex="entry.item.key === at ? 0 : -1" data-drag-grip v-bind="expanded" :aria-label="t('ui.moveCard', { card: entry.item.label })" @click="toggle"><Icon name="grip-vertical" size="sm" /></button>
              </template>
            </Menu>
          </div>
        </template>
      </TransitionGroup>
      <p v-if="rows.length === 0" class="ui-columns-list__nothing">{{ t('ui.noMatches') }}</p>
    </div>
    <div class="ui-columns-list__foot">
      <span>{{ t('ui.columnsShown', { n: number(on.length), total: number(all.length) }) }}</span>
      <Button variant="ghost" size="sm" :disabled="!choice.changed.value && !undo" @click="reset">{{ t(undo ? 'ui.undo' : 'ui.reset') }}</Button>
    </div>
    <p :id="`${id}-keys`" class="ui-visually-hidden">{{ t('ui.columnsKeys') }}</p>
    <drag.Words />
  </div>
</template>

<style scoped>
.ui-columns-list { display: flex; flex-direction: column; min-width: 15rem; padding: var(--ui-space-1) 0 0; font-size: var(--ui-text-sm); }
.ui-columns-list > :deep(.ui-input) { margin: var(--ui-space-1) var(--ui-space-2) var(--ui-space-2); }
.ui-columns-list__rows { position: relative; }
.ui-columns-list__row { display: flex; align-items: center; padding-inline: var(--ui-space-3) var(--ui-space-1); background: var(--ui-raised); user-select: none; }
.ui-columns-list__row[data-lifted="pointer"] { display: none; }
.ui-columns-list__row[data-lifted="keyboard"] { background: var(--ui-selected); }
.ui-columns-list__box { flex: 1; min-width: 0; }
@media (hover: hover) {
  .ui-columns-list__row:hover { background: var(--ui-surface-2); }
}
/* It says why the box is empty although nobody has emptied it. */
.ui-columns-list__squeezed { flex: none; margin-inline: var(--ui-space-2); color: var(--ui-muted); }
.ui-columns-list__order { margin-inline: var(--ui-space-2); color: var(--ui-muted); }
.ui-columns-list__grip { display: grid; flex: none; place-items: center; width: var(--ui-control-h-sm); height: var(--ui-control-h-sm); padding: 0; background: none; border: 0; border-radius: var(--ui-radius-sm); color: var(--ui-muted); cursor: grab; touch-action: none; }
.ui-columns-list__nothing { padding: var(--ui-space-3); color: var(--ui-muted); }
/* What is here, and the way back; it stays while the rows scroll. */
.ui-columns-list__foot { position: sticky; bottom: 0; display: flex; align-items: center; justify-content: space-between; min-height: var(--ui-control-h); margin-block-start: var(--ui-space-1); padding-inline: var(--ui-space-3) var(--ui-space-1); background: var(--ui-raised); border-block-start: var(--ui-border-width) solid var(--ui-divider); color: var(--ui-muted); font-variant-numeric: tabular-nums; }
</style>
