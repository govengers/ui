<script setup lang="ts">
// The lines, month by month. The current row is the only stop of Tab; arrows go from row to row, Enter
// does what the row's button says, right leads into the details. A placed row leaves to the left,
// where the ledger stands in the equation, and comes back from there.
import { nextTick, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../../../../../../ui/Icon/Icon.vue'
import { useShortcuts } from '../../../../../../ui/shortcuts'
import { useWords } from '../../parts/words'
import type { Line } from '../../rules/types'
import { isFiled } from '../../state/books'
import LineRow from './LineRow.vue'

const props = defineProps<{
  groups: readonly { month: string; lines: readonly Line[] }[]
  current: string | undefined
  /** The details stand beside the list: then the row they belong to is marked. */
  marked: boolean
  /** Rows travel only after something the visitor did, never while they search. */
  still: boolean
  beside: (id: string, step: 1 | -1) => Line | undefined
}>()
const emit = defineEmits<{ go: [id: string]; open: [id: string]; confirm: [line: Line]; choose: [line: Line]; into: [] }>()
const { t } = useI18n()
const { monthYear } = useWords()

const list = ref<HTMLElement | null>(null)
/** The button a row is worked with. */
async function focus(id = props.current, how?: FocusOptions): Promise<void> {
  await nextTick()
  list.value?.querySelector<HTMLElement>(`[data-line="${id}"] [data-main]`)?.focus(how)
}
defineExpose({ focus, holdsFocus: () => list.value?.contains(document.activeElement) ?? false })

function step(by: 1 | -1): void {
  const to = props.current === undefined ? undefined : props.beside(props.current, by)
  if (!to) return
  emit('go', to.id)
  void focus(to.id)
}
useShortcuts(() => t('accounting.bank.keys.group'), () => [
  { keys: 'arrowdown', label: t('accounting.bank.keys.next'), run: () => step(1), repeat: true },
  { keys: 'arrowup', label: t('accounting.bank.keys.previous'), run: () => step(-1), repeat: true },
  { keys: 'arrowright', label: t('accounting.bank.keys.into'), run: () => emit('into') },
], { scope: list })
/** A held Enter confirms one line, not ten. */
function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Enter' && event.repeat) event.preventDefault()
}
/** Focus by Tab or a press on the row's button makes it the current one. */
function onFocusin(event: FocusEvent): void {
  const id = (event.target as Element).closest<HTMLElement>('[data-line]')?.dataset['line']
  if (id !== undefined && id !== props.current) emit('go', id)
}
</script>

<template>
  <div ref="list" class="lines" @keydown="onKeydown" @focusin="onFocusin">
    <section v-for="group in groups" :key="group.month" :aria-label="monthYear(group.month)">
      <h2 class="month">{{ t('accounting.bank.group', { month: monthYear(group.month), n: group.lines.length }, group.lines.length) }}<Icon v-if="isFiled(group.month)" name="lock" size="sm" :label="t('accounting.filed', { month: monthYear(group.month) })" /></h2>
      <TransitionGroup tag="ul" name="ui-list" class="rows" :css="!still">
        <LineRow
          v-for="line in group.lines" :key="line.id" :line="line" :current="line.id === current" :marked="marked && line.id === current"
          @open="emit('open', line.id)" @confirm="emit('confirm', line)" @choose="emit('choose', line)"
        />
      </TransitionGroup>
    </section>
  </div>
</template>

<style scoped>
.lines { container: lines / inline-size; display: grid; gap: var(--ui-space-6); align-content: start; }
.month { margin: 0; padding: 0 var(--ui-space-3) var(--ui-space-2); display: flex; align-items: center; gap: var(--ui-space-2); font-family: var(--ui-font-sans); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-semibold); color: var(--ui-ink); border-block-end: var(--ui-table-edge, var(--ui-border-width)) solid var(--ui-ink); }
.rows { position: relative; list-style: none; margin: 0; padding: 0; }
.rows :deep(.ui-list-leave-to), .rows :deep(.ui-list-enter-from) { transform: translateX(calc(-2 * var(--ui-travel-lg))); }
.rows :deep(.ui-list-leave-active) { transition: opacity var(--ui-duration) var(--ui-ease-out), transform var(--ui-duration) var(--ui-ease-out); }
@container lines (max-width: 30rem) { .month { padding-inline: 0; } }
</style>
