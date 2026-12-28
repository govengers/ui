<script setup lang="ts">
// ReactionBar: who said what to a message without writing one. Each mark once, with a count and the
// names; the reader's own is pressed, and a press takes it back. A mark of one's own arrives with a
// small movement, one of somebody else's changes the number only.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../Icon/Icon.vue'
import Tooltip from '../Tooltip/Tooltip.vue'
import ReactionPicker from './ReactionPicker.vue'
import { standardMarks, type Reaction, type ReactionMark } from './reactions'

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
const markOf = (value: string): ReactionMark => {
  const own = props.marks?.find((mark) => mark.value === value)
  if (own || props.marks) return own ?? { value, label: value }
  const standard = standardMarks.find((mark) => mark.value === value)
  return standard ? { value, icon: standard.icon, label: t(standard.key) } : { value, label: value }
}
const shown = computed(() => props.reactions.map((reaction) => {
  const mark = markOf(reaction.mark)
  const count = reaction.names.length + (reaction.mine ? 1 : 0)
  const names = new Intl.ListFormat(locale.value).format([...reaction.names, ...(reaction.mine ? [t('ui.reactionYou')] : [])])
  // A word says itself; an icon needs its word in front of the names.
  return { reaction, mark, count, names: mark.icon || props.marks ? `${mark.label}: ${names}` : names, isWord: !mark.icon && mark.label === mark.value }
}).filter(({ count }) => count > 0))

/** The mark the reader set last, for the moment of its movement. */
const landed = ref<string>()
let pressed: string | undefined
function toggle(mark: string): void {
  pressed = mark
  emit('toggle', mark)
}
const mine = computed(() => props.reactions.filter((reaction) => reaction.mine).map((reaction) => reaction.mark))
watch(mine, (now, before) => {
  const added = now.find((mark) => !before.includes(mark))
  if (added !== undefined && added === pressed) landed.value = added
  if (now.length !== before.length) pressed = undefined
})
</script>

<template>
  <div v-if="shown.length > 0" class="ui-reactions" role="group" :aria-label="t('ui.reactions')">
    <Tooltip v-for="{ reaction, mark, count, names, isWord } in shown" :key="reaction.mark" :text="names" kind="label">
      <component
        :is="readonly ? 'span' : 'button'" :type="readonly ? undefined : 'button'" class="ui-reactions__mark" :data-mine="reaction.mine || undefined" :data-action="readonly ? undefined : action"
        :role="readonly ? 'img' : undefined" :aria-pressed="readonly ? undefined : reaction.mine === true" :aria-label="isWord ? `${mark.label}, ${names}` : names" :data-landed="landed === reaction.mark || undefined"
        @click="readonly || toggle(reaction.mark)" @animationend="landed = undefined"
      >
        <slot name="mark" :mark="mark"><Icon v-if="mark.icon" :name="mark.icon" size="sm" class="ui-reactions__icon" /><span v-else class="ui-reactions__word">{{ mark.label }}</span></slot>
        <span class="ui-reactions__count">{{ count }}</span>
      </component>
    </Tooltip>
    <ReactionPicker v-if="!readonly" :marks="marks" :words="words" :chosen="mine" :action="action" @pick="toggle"><template #mark="scope"><slot name="mark" v-bind="scope"><Icon v-if="scope.mark.icon" :name="scope.mark.icon" /><template v-else>{{ scope.mark.label }}</template></slot></template></ReactionPicker>
  </div>
</template>

<style scoped>
.ui-reactions { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-1); }
.ui-reactions__mark { display: inline-flex; align-items: center; gap: var(--ui-space-1); min-height: 1.75rem; padding: 0 var(--ui-space-2); border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-control); background: var(--ui-surface); color: var(--ui-ink-2); font-size: var(--ui-text-xs); font-weight: var(--ui-weight-medium); line-height: 1; transition: background-color var(--ui-duration-fast) var(--ui-ease), border-color var(--ui-duration-fast) var(--ui-ease); }
.ui-reactions__mark[data-mine] { border-color: var(--ui-accent); background: var(--ui-selected); color: var(--ui-on-selected); }
.ui-reactions__word { max-width: 16ch; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ui-reactions__count { min-width: 1ch; text-align: center; }
@media (hover: hover) {
  button.ui-reactions__mark:hover { border-color: var(--ui-border-strong); background: var(--ui-surface-2); }
  button.ui-reactions__mark[data-mine]:hover { border-color: var(--ui-accent); background: var(--ui-selected); }
}
button.ui-reactions__mark:active { transition: none; background: var(--ui-surface-3); }
@media (pointer: coarse) {
  /* The mark stays as high as it is, the finger gets the space above and below it. */
  .ui-reactions { gap: calc(var(--ui-touch-min) - 2rem) var(--ui-space-2); margin-block: calc((var(--ui-touch-min) - 2rem) / 2); }
  button.ui-reactions__mark { position: relative; min-width: var(--ui-touch-min); min-height: 2rem; justify-content: center; }
  button.ui-reactions__mark::before { content: ""; position: absolute; inset: calc((2rem - var(--ui-touch-min)) / 2) calc(-1 * var(--ui-space-1)); }
}
.ui-reactions__mark[data-landed] > .ui-reactions__icon { animation: ui-reactions-land var(--ui-duration-spring) var(--ui-ease-spring); }
@keyframes ui-reactions-land { from { scale: calc(1 - var(--ui-motion) * 0.4); } }
</style>
