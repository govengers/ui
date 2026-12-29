<script setup lang="ts">
// ReactionPicker: the button that opens the marks, each with its word, and a word of one's own. On the
// bar behind the reactions that are there, and in a message's row of actions, where there is no bar yet.
import { computed, nextTick, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import Icon from '../Icon/Icon.vue'
import Popover from '../Popover/Popover.vue'
import { useKeptFocus } from '../focus'
import { moveActive } from '../listbox'
import { longestWord, sameWord, standardMarks, type ReactionMark } from './reactions'

const props = withDefaults(defineProps<{
  /** The marks on offer; without them the eight of the collection. */
  marks?: readonly ReactionMark[] | undefined
  /** The marks the reader has set already. */
  chosen?: readonly string[] | undefined
  /** A word of up to 16 characters may be written instead. */
  words?: boolean | undefined
  /** The call a press leads to, as the agent's name for it. */
  action?: string | undefined
}>(), { words: true })
const emit = defineEmits<{
  /** `written`: it was typed, and is no mark on offer. */
  pick: [mark: string, written?: boolean]
}>()
defineSlots<{
  mark?: (scope: { mark: ReactionMark }) => unknown
  trigger?: (scope: { toggle: () => void; expanded: Record<string, unknown> }) => unknown
  /** Over the marks. */
  head?: () => unknown
}>()

const { t, locale } = useI18n()
const offered = computed<readonly ReactionMark[]>(() => props.marks ?? standardMarks.map(({ value, icon, key }) => ({ value, icon, label: t(key) })))
const popover = ref<InstanceType<typeof Popover> | null>(null)
const open = ref(false)
const grid = ref<HTMLElement | null>(null)
const field = ref<HTMLInputElement | null>(null)
const word = ref('')
const at = ref(0)
/** The one stop of the Tab key; the marks on offer may have become fewer. */
const stop = computed(() => Math.min(at.value, offered.value.length - 1))
const markAt = (index: number): HTMLElement | undefined => grid.value?.querySelectorAll<HTMLElement>('button')[index]
useKeptFocus(grid, () => markAt(stop.value))

async function opened(): Promise<void> {
  at.value = 0
  await nextTick()
  focusMark(0)
}
function focusMark(index: number): void {
  at.value = index
  markAt(index)?.focus()
}
/** Marks in a row. */
const across = 2
/** One stop of the Tab key; the arrows walk, up and down by rows. Whoever types writes a word: the field takes the letter. */
function onKeydown(event: KeyboardEvent): void {
  const { key } = event
  if (field.value && /^\S$/u.test(key) && !event.ctrlKey && !event.metaKey && !event.altKey) {
    // It is no shortcut of the page then.
    event.stopPropagation()
    return field.value.focus()
  }
  const count = offered.value.length
  const rtl = getComputedStyle(grid.value!).direction === 'rtl'
  const along = key === (rtl ? 'ArrowLeft' : 'ArrowRight') ? 'ArrowDown' : key === (rtl ? 'ArrowRight' : 'ArrowLeft') ? 'ArrowUp' : key
  let next: number | undefined
  if (key === 'ArrowDown' || key === 'ArrowUp') next = stop.value + (key === 'ArrowDown' ? across : -across)
  else next = moveActive(stop.value, count, along)
  if (next === undefined) return
  event.preventDefault()
  if (next >= 0 && next < count) focusMark(next)
}
function pick(mark: string, written = false): void {
  popover.value?.close()
  emit('pick', mark, written)
}
function write(): void {
  const text = word.value.trim()
  if (text === '') return void field.value?.focus()
  word.value = ''
  // The word of a mark is that mark; one that is set already stays: whoever writes it does not take it back.
  const known = offered.value.find((mark) => [mark.value, mark.label].some((one) => sameWord(one, text, locale.value)))?.value ?? props.chosen?.find((one) => sameWord(one, text, locale.value))
  if (known !== undefined && props.chosen?.includes(known)) popover.value?.close()
  else pick(known ?? text, known === undefined)
}
/** A word that was refused stands in the field again, unless the next one is being written. */
function putBack(text: string): void {
  if (word.value === '') word.value = text
}

defineExpose({
  open: () => popover.value?.open(),
  putBack,
  /** It is open, or holds a word that was not sent: whoever draws it lets it stand. */
  busy: computed(() => open.value || word.value !== ''),
})
</script>

<template>
  <Popover ref="popover" v-model="open" :label="t('ui.reactionAdd')" @open="opened">
    <template #trigger="{ toggle, expanded }">
      <slot name="trigger" :toggle="toggle" :expanded="expanded">
        <Button size="sm" variant="ghost" :label="t('ui.reactionAdd')" v-bind="expanded" @click="toggle"><template #icon><Icon name="face-slightly-smiling-plus" /></template></Button>
      </slot>
    </template>
    <div class="ui-reaction-picker">
      <slot name="head" />
      <div ref="grid" class="ui-reaction-picker__marks" role="group" :aria-label="t('ui.reactionAdd')" @keydown="onKeydown">
        <button
          v-for="(mark, index) in offered" :key="mark.value" type="button" class="ui-reaction-picker__mark" :data-action="action" :aria-pressed="chosen?.includes(mark.value) ? 'true' : 'false'" :tabindex="index === stop ? 0 : -1"
          @click="pick(mark.value)"
        ><slot name="mark" :mark="mark"><Icon v-if="mark.icon" :name="mark.icon" size="sm" /></slot><span class="ui-reaction-picker__label">{{ mark.label }}</span></button>
      </div>
      <form v-if="words" class="ui-reaction-picker__word" @submit.prevent.stop="write">
        <input ref="field" v-model="word" type="text" name="reactionWord" class="ui-reaction-picker__field" :maxlength="longestWord" :placeholder="t('ui.reactionWord')" :aria-label="t('ui.reactionWord')" autocomplete="off">
        <Button type="submit" size="sm" :data-action="action">{{ t('ui.reactionAddWord') }}</Button>
      </form>
    </div>
  </Popover>
</template>

<style scoped>
.ui-reaction-picker { width: min(17rem, calc(100vw - 2 * var(--ui-space-4))); padding: var(--ui-space-2); }
.ui-reaction-picker__marks { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 var(--ui-space-1); }
.ui-reaction-picker__mark { display: flex; align-items: center; gap: var(--ui-space-2); min-height: var(--ui-control-h-sm); padding: var(--ui-space-1) var(--ui-space-2); border: 0; border-radius: var(--ui-radius-control); background: none; color: var(--ui-ink); font-size: var(--ui-text-sm); line-height: var(--ui-leading-tight); text-align: start; transition: background-color var(--ui-duration-fast) var(--ui-ease); }
.ui-reaction-picker__label { min-width: 0; overflow-wrap: anywhere; }
.ui-reaction-picker__mark > .ui-icon { color: var(--ui-muted); }
.ui-reaction-picker__mark[aria-pressed="true"] > .ui-icon { color: inherit; }
.ui-reaction-picker__mark[aria-pressed="true"] { background: var(--ui-selected); color: var(--ui-on-selected); }
@media (hover: hover) {
  .ui-reaction-picker__mark:hover:not([aria-pressed="true"]) { background: var(--ui-surface-2); }
}
@media (pointer: coarse) {
  .ui-reaction-picker__mark { min-height: var(--ui-touch-min); }
}
@media (forced-colors: active) {
  .ui-reaction-picker__mark[aria-pressed="true"] { forced-color-adjust: none; background: Highlight; color: HighlightText; }
}
.ui-reaction-picker__mark:active { transition: none; background: var(--ui-surface-3); }
.ui-reaction-picker__mark:focus-visible { outline-offset: calc(var(--ui-border-width) * -2); }
.ui-reaction-picker__word { display: flex; gap: var(--ui-space-2); margin-block-start: var(--ui-space-2); padding-block-start: var(--ui-space-2); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.ui-reaction-picker__field { flex: 1; min-width: 0; min-height: var(--ui-control-h-sm); padding-inline: var(--ui-space-2); border: var(--ui-border-width) solid var(--ui-border-strong); border-radius: var(--ui-radius-control); background: var(--ui-surface); font-size: max(var(--ui-field-text-min), var(--ui-text-sm)); }
</style>
