<script setup lang="ts">
// ColumnsList: the columns of a table to tick and to put in order, in the panel of ColumnsPicker or on a
// page of the sheet. Ticking changes the table behind it at once.
import { computed, nextTick, ref, useId, watch } from 'vue'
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
import type { ColumnChoice } from './columns'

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

/** What a narrow table was asked to show all the same, and is not to any more, is again as the page wants it: gone here, and there on a wide screen. */
async function choose(key: string, wanted: boolean): Promise<void> {
  if (!wanted && props.choice.release(key)) {
    await nextTick()
    if (!on.value.includes(key)) return
  }
  props.choice.set(key, wanted)
}

/** So many are found by looking. */
const many = 12
const text = ref('')
/** While a search leaves fewer of them, their room stays: a panel over its button would shrink towards it, and take the field from under the eyes. */
const room = ref<string>()
/** The same across: a shorter list, or the sign that empties the field, would give a panel at the end of its button another edge at the start. */
const across = ref<string>()
const root = ref<HTMLElement | null>(null)
watch(() => text.value.trim() !== '', (narrowed) => {
  room.value = narrowed ? `${list.value?.offsetHeight}px` : undefined
  // It stays when the text goes: the sign is on its way out for a moment longer.
  across.value ??= `${root.value?.offsetWidth}px`
})
const found = computed(() => (text.value.trim() ? matchOptions(all.value, text.value) : all.value))

// ---- to put in order ----
const start = computed(() => props.choice.pinned.value)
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
const canMove = (key: string): boolean => free.value.length > 1 && free.value.some((column) => column.key === key)
/** Among the few that a search has found nobody can say between which two it goes: then only the two ends are offered. */
const searching = computed(() => text.value.trim() !== '')
const movable = (key: string): boolean => !searching.value && canMove(key)
function step(key: string, by: number): void {
  if (!movable(key)) return
  const at = free.value.findIndex((column) => column.key === key)
  const to = Math.min(free.value.length - 1, Math.max(0, at + by))
  if (at >= 0 && to !== at) drag.move(key, to)
}
const waysOf = (key: string): MenuItem[] => {
  const at = free.value.findIndex((column) => column.key === key)
  const last = free.value.length - 1
  // The search has done its job: the column is seen where it stands now.
  const toEnd = (by: number) => (): void => {
    text.value = ''
    step(key, by)
  }
  const ends: MenuItem[] = [
    { label: t('ui.moveFirst'), disabled: at === 0, run: toEnd(-last) },
    { label: t('ui.moveLast'), disabled: at === last, run: toEnd(last) },
  ]
  return searching.value ? ends : [
    { label: t('ui.moveUp'), icon: 'arrow-up', keys: 'alt+arrowup', disabled: at === 0, run: () => step(key, -1) },
    { label: t('ui.moveDown'), icon: 'arrow-down', keys: 'alt+arrowdown', disabled: at === last, run: () => step(key, 1) },
    ...ends,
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
    // Without Alt the grip opens its menu with these.
    event.stopPropagation()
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

/** "newest first": of a column that is hidden, too, for then no head says what the rows are in the order of. */
function sorted(column: { key: string; label: string }): string {
  const [up, down] = orderWords(column as TableColumn, t)
  return inSentence(props.order!.direction === 'asc' ? up : down, locale.value)
}
const number = (n: number): string => new Intl.NumberFormat(locale.value).format(n)
const count = computed(() => t('ui.columnsShown', { n: number(on.value.length), total: number(all.value.length) }))
</script>

<template>
  <div ref="root" class="ui-columns-list" :style="{ '--_across': across }">
    <Input v-if="all.length > many" v-model="text" type="search" size="sm" :placeholder="t('ui.search')" :aria-label="t('ui.searchIn', { name: t('ui.columns') })" />
    <div ref="list" class="ui-columns-list__rows ui-fade-end" :style="{ height: room }" role="group" :aria-label="t('ui.columns')" :aria-describedby="`${id}-keys`" @keydown.capture="onKeydown" @focusin="enter">
      <TransitionGroup name="ui-list" @before-leave="(row) => row.setAttribute('inert', '')">
        <template v-for="entry in rows" :key="entry.kind === 'gap' ? 'gap' : entry.item.key">
          <div v-if="entry.kind === 'gap'" class="ui-columns-list__gap" :style="{ height: `${drag.lift.value?.size.height}px` }" />
          <div v-else class="ui-columns-list__row" :data-column="entry.item.key" v-bind="movable(entry.item.key) ? drag.item(entry.item.key) : {}">
            <Checkbox size="sm" class="ui-columns-list__box" :model-value="on.includes(entry.item.key)" :disabled="fixed(entry.item.key, entry.item.required)" @update:model-value="choose(entry.item.key, Boolean($event))">
              <span class="ui-columns-list__words"><span>{{ entry.item.label }}</span>
                <!-- What the box alone does not say is read with it. -->
                <span v-if="order?.key === entry.item.key" class="ui-columns-list__note"><span class="ui-visually-hidden">{{ t('ui.orderedByThis') }}: </span>{{ sorted(entry.item) }}</span>
                <span v-if="squeezed(entry.item.key)" class="ui-columns-list__note">{{ t('ui.columnNoRoom') }}</span>
              </span>
            </Checkbox>
            <Menu v-if="canMove(entry.item.key)" :items="waysOf(entry.item.key)" :label="t('ui.moveCard', { card: entry.item.label })">
              <template #trigger="{ toggle, expanded }">
                <button type="button" class="ui-columns-list__grip" :tabindex="entry.item.key === at || fixed(entry.item.key, entry.item.required) ? 0 : -1" data-drag-grip :data-still="searching || undefined" v-bind="expanded" :aria-label="t('ui.moveCard', { card: entry.item.label })" @click="toggle"><Icon name="grip-vertical" size="sm" /></button>
              </template>
            </Menu>
          </div>
        </template>
      </TransitionGroup>
      <p v-if="rows.length === 0" class="ui-columns-list__nothing">{{ t('ui.noMatches') }}</p>
    </div>
    <div class="ui-columns-list__foot">
      <span aria-hidden="true">{{ count }}</span>
      <Button variant="ghost" size="sm" :disabled="!choice.changed.value && !choice.undo.value" @click="choice.undo.value ? choice.undo.value() : choice.reset()">{{ t(choice.undo.value ? 'ui.undo' : 'ui.reset') }}</Button>
    </div>
    <p class="ui-visually-hidden" role="status">{{ rows.length === 0 ? t('ui.noMatches') : count }}</p>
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
.ui-columns-list__box :deep(.ui-checkbox__text) { flex: 1; }
.ui-columns-list__words { display: flex; flex-wrap: wrap; justify-content: space-between; column-gap: var(--ui-space-3); padding-inline-end: var(--ui-space-2); }
.ui-columns-list__note { color: var(--ui-muted); }
.ui-columns-list__grip { display: grid; flex: none; place-items: center; width: var(--ui-control-h-sm); height: var(--ui-control-h-sm); padding: 0; background: none; border: 0; border-radius: var(--ui-radius-sm); color: var(--ui-muted); cursor: grab; touch-action: none; }
.ui-columns-list__grip[data-still] { cursor: pointer; touch-action: auto; }
.ui-columns-list__nothing { padding: var(--ui-space-3); color: var(--ui-muted); }
/* In a panel the rows scroll between the search and the foot. */
:global(.ui-popover__body:has(> .ui-columns-list)) { display: flex; flex-direction: column; }
:global(.ui-popover__body > .ui-columns-list) { flex: 0 1 auto; width: var(--_across, auto); min-height: 0; }
:global(.ui-popover__body > .ui-columns-list > .ui-columns-list__rows) { min-height: 8rem; overflow: hidden auto; overscroll-behavior: contain; }
/* What is here, and the way back; it stays while the rows scroll. */
.ui-columns-list__foot { position: sticky; bottom: 0; display: flex; align-items: center; justify-content: space-between; min-height: var(--ui-control-h); margin-block-start: var(--ui-space-1); padding-inline: var(--ui-space-3) var(--ui-space-1); background: var(--ui-raised); border-block-start: var(--ui-border-width) solid var(--ui-divider); color: var(--ui-muted); font-variant-numeric: tabular-nums; }
</style>
