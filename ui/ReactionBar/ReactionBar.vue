<script setup lang="ts">
// ReactionBar: who said what to a message without writing one. Each mark once, with a count and the
// names; the reader's own is pressed, and a press takes it back. A mark of one's own arrives with a
// small movement, one of somebody else's changes the number only. A finger gets no tooltip: for it the
// names stand first in the panel of the picker. Closed for good it is one button that says who they were.
import { computed, nextTick, onBeforeUpdate, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../Icon/Icon.vue'
import Popover from '../Popover/Popover.vue'
import Tooltip from '../Tooltip/Tooltip.vue'
import { controlsIn, rememberFocus, useKeptFocus } from '../focus'
import ReactionPicker from './ReactionPicker.vue'
import { sameWord, standardMarks, type Reaction, type ReactionMark } from './reactions'

const props = withDefaults(defineProps<{
  reactions: readonly Reaction[]
  /** The marks on offer; without them the eight of the collection. */
  marks?: readonly ReactionMark[] | undefined
  /** A word of up to 16 characters may be written instead of a mark. */
  words?: boolean | undefined
  /** Nothing can be pressed: an archived conversation. */
  readonly?: boolean | undefined
  /** The name of the call that `toggle` leads to, for the agent. */
  action?: string | undefined
}>(), { words: true })
const emit = defineEmits<{
  /** Set it, or take it back when it is the reader's already. */
  toggle: [mark: string]
}>()
defineSlots<{ mark?: (scope: { mark: ReactionMark }) => unknown }>()

const { t, locale } = useI18n()
/** So many a hint and the name of a mark hold; all of them stand in the panel. */
const fewNames = 8
const markOf = (value: string): ReactionMark => {
  const own = props.marks?.find((mark) => mark.value === value)
  if (own || props.marks) return own ?? { value, label: value }
  const standard = standardMarks.find((mark) => mark.value === value)
  return standard ? { value, icon: standard.icon, label: t(standard.key) } : { value, label: value }
}
const shown = computed(() => props.reactions.map((reaction) => {
  const mark = markOf(reaction.mark)
  const count = reaction.names.length + (reaction.mine ? 1 : 0)
  const you = reaction.mine ? [t('ui.reactionYou')] : []
  const all = new Intl.ListFormat(locale.value).format([...reaction.names, ...you])
  const some = count > fewNames ? t('ui.namesMore', { names: [...reaction.names.slice(0, fewNames - 1 - you.length), ...you].join(', '), n: count - fewNames + 1 }) : all
  return { reaction, mark, count, all: `${mark.label}: ${all}`, names: `${mark.label}: ${some}`, said: `${mark.label}, ${count}: ${some}` }
}).filter(({ count }) => count > 0))

const mine = computed(() => props.reactions.filter((reaction) => reaction.mine).map((reaction) => reaction.mark))
const long = computed(() => shown.value.some(({ count }) => count > fewNames))
/** The mark the reader set last, for the moment of its movement. */
const landed = ref<string>()
let pressed: string | undefined
/** The reader's own words on their way: one that is refused goes back into the field. */
const written = new Set<string>()
const picker = ref<InstanceType<typeof ReactionPicker> | null>(null)
/** From the picker. A mark is that mark; a word somebody else wrote already is theirs, however it is spelled. */
function pick(mark: string, word = false): void {
  const there = word ? shown.value.find((one) => sameWord(one.mark.label, mark, locale.value)) : undefined
  if (there?.reaction.mine) return
  if (word && !there) written.add(mark)
  void toggle(there?.reaction.mark ?? mark)
}
async function toggle(mark: string): Promise<void> {
  const back = rememberFocus()
  if (mine.value.includes(mark)) written.delete(mark)
  pressed = mark
  emit('toggle', mark)
  // One's own that nobody shares is gone with the press.
  await nextTick()
  back()
}
watch(mine, (now, before) => {
  const added = now.find((mark) => !before.includes(mark))
  if (added !== undefined && added === pressed) landed.value = added
  if (now.length !== before.length) pressed = undefined
  // Set, and gone again without a press: the call was refused.
  for (const word of before) if (!now.includes(word) && written.delete(word)) picker.value?.putBack(word)
})
/** Somebody takes a mark back that has the focus here: it goes to the one in its place, else to the last. */
const bar = ref<HTMLElement | null>(null)
let place = 0
onBeforeUpdate(() => { place = bar.value ? controlsIn(bar.value).indexOf(document.activeElement as HTMLElement) : 0 })
useKeptFocus(bar, () => {
  const left = controlsIn(bar.value!)
  return left[Math.min(place, left.length - 1)]
})
</script>

<template>
  <Popover v-if="readonly && shown.length > 0" :label="t('ui.reactions')">
    <template #trigger="{ toggle: open, expanded }">
      <button type="button" class="ui-reactions" data-readonly :aria-label="`${t('ui.reactions')}: ${shown.map(({ mark, count }) => `${mark.label} ${count}`).join(', ')}`" v-bind="expanded" @click="open">
        <span v-for="{ reaction, mark, count } in shown" :key="reaction.mark" class="ui-reactions__was">
          <slot name="mark" :mark="mark"><Icon v-if="mark.icon" :name="mark.icon" size="sm" class="ui-reactions__icon" /><span v-else class="ui-reactions__word">{{ mark.label }}</span></slot>
          <span class="ui-reactions__count">{{ count }}</span>
        </span>
        <Icon name="chevron-down" size="sm" class="ui-reactions__more" />
      </button>
    </template>
    <ul class="ui-reactions__who" data-alone role="list"><li v-for="{ reaction, all } in shown" :key="reaction.mark">{{ all }}</li></ul>
  </Popover>
  <div v-else-if="!readonly && (shown.length > 0 || picker?.busy)" ref="bar" class="ui-reactions" role="group" :aria-label="t('ui.reactions')">
    <Tooltip v-for="{ reaction, mark, count, names, said } in shown" :key="reaction.mark" :text="names" kind="label">
      <button
        type="button" class="ui-reactions__mark" :data-mine="reaction.mine || undefined" :data-action="action" :aria-pressed="reaction.mine === true" :aria-label="said" :data-landed="landed === reaction.mark || undefined"
        @click="toggle(reaction.mark)" @animationend="landed = undefined"
      >
        <slot name="mark" :mark="mark"><Icon v-if="mark.icon" :name="mark.icon" size="sm" class="ui-reactions__icon" /><span v-else class="ui-reactions__word">{{ mark.label }}</span></slot>
        <span class="ui-reactions__count">{{ count }}</span>
      </button>
    </Tooltip>
    <ReactionPicker ref="picker" :marks="marks" :words="words" :chosen="mine" :action="action" @pick="pick">
      <template #mark="scope"><slot name="mark" v-bind="scope"><Icon v-if="scope.mark.icon" :name="scope.mark.icon" /></slot></template>
      <template #head><ul v-if="shown.length > 0" class="ui-reactions__who" role="list" :data-long="long || undefined" :tabindex="long ? 0 : undefined" :aria-label="t('ui.reactions')"><li v-for="{ reaction, all } in shown" :key="reaction.mark">{{ all }}</li></ul></template>
    </ReactionPicker>
  </div>
</template>

<style scoped>
.ui-reactions { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-1); }
.ui-reactions__mark { display: inline-flex; align-items: center; gap: var(--ui-space-1); min-height: 1.75rem; padding: 0 var(--ui-space-2); border: var(--ui-border-width) solid var(--ui-choice-line); border-radius: var(--ui-radius-control); background: var(--ui-surface); color: var(--ui-ink-2); font-size: var(--ui-text-xs); font-weight: var(--ui-weight-medium); line-height: 1; transition: background-color var(--ui-duration-fast) var(--ui-ease), border-color var(--ui-duration-fast) var(--ui-ease); }
/* Pressed, like every Button that is on. */
.ui-reactions__mark[data-mine] { border-color: var(--ui-button-on-line); background: var(--ui-current); color: var(--ui-on-current); }
.ui-reactions__word { max-width: 16ch; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
/* A number beside a word is set apart from it: "Monday", and two of them. */
.ui-reactions__count { min-width: 1ch; font-weight: var(--ui-weight-normal); text-align: center; }
.ui-reactions__word + .ui-reactions__count { margin-inline-start: var(--ui-space-1); color: var(--ui-muted); }
.ui-reactions__mark[data-mine] > .ui-reactions__count { color: inherit; }
.ui-reactions__who { margin: 0 0 var(--ui-space-2); padding: 0 var(--ui-space-2) var(--ui-space-2); border-block-end: var(--ui-border-width) solid var(--ui-divider); font-size: var(--ui-text-sm); list-style: none; }
/* A hundred names scroll by themselves: the marks stay in sight. */
.ui-reactions__who[data-long] { max-height: 9rem; overflow-y: auto; overscroll-behavior: contain; }
.ui-reactions__who > li { padding-block: var(--ui-space-1); overflow-wrap: anywhere; }
/* Where a finger may come, too, the names are never a tooltip's alone. */
@media (hover: hover) and (not (any-pointer: coarse)) {
  .ui-reactions__who:not([data-alone], [data-long]) { display: none; }
}
.ui-reactions__who[data-alone] { max-width: min(20rem, calc(100vw - 2 * var(--ui-space-4))); margin: 0; padding: var(--ui-space-2) var(--ui-space-3); border: 0; }
/* Nothing to press but the whole: no box around a mark, which would look as if it could be set. */
.ui-reactions[data-readonly] { width: fit-content; gap: var(--ui-space-1) var(--ui-space-3); min-height: 1.75rem; margin-inline-start: calc(-1 * var(--ui-space-2)); padding: 0 var(--ui-space-2); border: 0; border-radius: var(--ui-radius-control); background: none; color: var(--ui-ink-2); font-size: var(--ui-text-xs); font-weight: var(--ui-weight-medium); }
.ui-reactions__more { color: var(--ui-muted); }
.ui-reactions__was { display: inline-flex; align-items: center; gap: var(--ui-space-1); }
@media (forced-colors: active) {
  .ui-reactions__mark[data-mine] { forced-color-adjust: none; border-color: Highlight; background: Highlight; color: HighlightText; }
}
@media (hover: hover) {
  .ui-reactions[data-readonly]:hover { background: var(--ui-surface-2); }
  button.ui-reactions__mark:hover { border-color: var(--ui-border-strong); background: var(--ui-surface-2); }
  button.ui-reactions__mark[data-mine]:hover { border-color: var(--ui-button-on-line); background: color-mix(in srgb, var(--ui-current) 94%, var(--ui-ink)); }
}
button.ui-reactions__mark:active { transition: none; background: var(--ui-surface-3); color: var(--ui-ink); }
@media (pointer: coarse) {
  /* The mark stays as high as it is, the finger gets the space above and below it. */
  .ui-reactions { gap: calc(var(--ui-touch-min) - 2rem) var(--ui-space-2); margin-block: calc((var(--ui-touch-min) - 2rem) / 2); }
  button.ui-reactions__mark { position: relative; min-width: var(--ui-touch-min); min-height: 2rem; justify-content: center; }
  button.ui-reactions__mark::before { content: ""; position: absolute; inset: calc((2rem - var(--ui-touch-min)) / 2 - var(--ui-border-width)) calc(-1 * var(--ui-space-1) - var(--ui-border-width)); }
  .ui-reactions[data-readonly] { min-height: var(--ui-touch-min); margin-block: 0; }
}
.ui-reactions__mark[data-landed] > .ui-reactions__icon { animation: ui-reactions-land var(--ui-duration-spring) var(--ui-ease-spring); }
@keyframes ui-reactions-land { from { scale: calc(1 - var(--ui-motion) * 0.4); } }
@media print { .ui-reactions > :deep(.ui-popover) { display: none; } }
</style>
