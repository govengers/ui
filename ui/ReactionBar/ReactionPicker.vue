<script setup lang="ts">
// ReactionPicker: the button that opens the marks, and a word of one's own. On the bar behind the
// reactions that are there, and in a message's row of actions, where there is no bar yet.
import { computed, nextTick, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import Icon from '../Icon/Icon.vue'
import Popover from '../Popover/Popover.vue'
import Tooltip from '../Tooltip/Tooltip.vue'
import { moveActive } from '../listbox'
import { longestWord, standardMarks, type ReactionMark } from './reactions'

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
const emit = defineEmits<{ pick: [mark: string] }>()
defineSlots<{
  mark?: (scope: { mark: ReactionMark }) => unknown
  trigger?: (scope: { toggle: () => void; expanded: Record<string, unknown> }) => unknown
}>()

const { t } = useI18n()
const offered = computed<readonly ReactionMark[]>(() => props.marks ?? standardMarks.map(({ value, icon, key }) => ({ value, icon, label: t(key) })))
const popover = ref<InstanceType<typeof Popover> | null>(null)
const grid = ref<HTMLElement | null>(null)
const word = ref('')
const at = ref(0)

async function opened(): Promise<void> {
  word.value = ''
  at.value = 0
  await nextTick()
  focusMark(0)
}
function focusMark(index: number): void {
  at.value = index
  grid.value?.querySelectorAll<HTMLElement>('button')[index]?.focus()
}
/** One stop of the Tab key; the arrows walk, up and down by rows of four. */
function onKeydown(event: KeyboardEvent): void {
  const { key } = event
  const count = offered.value.length
  const rtl = getComputedStyle(grid.value!).direction === 'rtl'
  const along = key === (rtl ? 'ArrowLeft' : 'ArrowRight') ? 'ArrowDown' : key === (rtl ? 'ArrowRight' : 'ArrowLeft') ? 'ArrowUp' : key
  let next: number | undefined
  if (key === 'ArrowDown' || key === 'ArrowUp') next = at.value + (key === 'ArrowDown' ? 4 : -4)
  else next = moveActive(at.value, count, along)
  if (next === undefined) return
  event.preventDefault()
  if (next >= 0 && next < count) focusMark(next)
}
function pick(mark: string): void {
  popover.value?.close()
  emit('pick', mark)
}
function write(): void {
  const text = word.value.trim()
  if (text !== '') pick(text)
}

defineExpose({ open: () => popover.value?.open() })
</script>

<template>
  <Popover ref="popover" :label="t('ui.reactionAdd')" @open="opened">
    <template #trigger="{ toggle, expanded }">
      <slot name="trigger" :toggle="toggle" :expanded="expanded">
        <Button size="sm" variant="ghost" :label="t('ui.reactionAdd')" v-bind="expanded" @click="toggle"><template #icon><Icon name="face-slightly-smiling-plus" /></template></Button>
      </slot>
    </template>
    <div class="ui-reaction-picker">
      <div ref="grid" class="ui-reaction-picker__marks" role="group" :aria-label="t('ui.reactionAdd')" @keydown="onKeydown">
        <Tooltip v-for="(mark, index) in offered" :key="mark.value" :text="mark.label" kind="label">
          <button
            type="button" class="ui-reaction-picker__mark" :data-action="action" :aria-label="mark.label" :aria-pressed="chosen?.includes(mark.value) ? 'true' : 'false'" :tabindex="index === at ? 0 : -1"
            @click="pick(mark.value)"
          >
            <slot name="mark" :mark="mark"><Icon v-if="mark.icon" :name="mark.icon" /><template v-else>{{ mark.label }}</template></slot>
          </button>
        </Tooltip>
      </div>
      <form v-if="words" class="ui-reaction-picker__word" @submit.prevent="write">
        <input v-model="word" type="text" name="reactionWord" class="ui-reaction-picker__field" :maxlength="longestWord" :placeholder="t('ui.reactionWord')" :aria-label="t('ui.reactionWord')" autocomplete="off">
        <Button type="submit" size="sm" :data-action="action">{{ t('ui.reactionAddWord') }}</Button>
      </form>
    </div>
  </Popover>
</template>

<style scoped>
.ui-reaction-picker { padding: var(--ui-space-2); }
.ui-reaction-picker__marks { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--ui-space-1); }
.ui-reaction-picker__mark { display: grid; place-items: center; min-width: var(--ui-control-h); min-height: var(--ui-control-h); padding: 0; border: 0; border-radius: var(--ui-radius-control); background: none; color: var(--ui-ink-2); transition: background-color var(--ui-duration-fast) var(--ui-ease); }
.ui-reaction-picker__mark[aria-pressed="true"] { background: var(--ui-selected); color: var(--ui-on-selected); }
@media (hover: hover) {
  .ui-reaction-picker__mark:hover:not([aria-pressed="true"]) { background: var(--ui-surface-2); color: var(--ui-ink); }
}
.ui-reaction-picker__mark:active { transition: none; background: var(--ui-surface-3); }
.ui-reaction-picker__mark:focus-visible { outline-offset: calc(var(--ui-border-width) * -2); }
.ui-reaction-picker__word { display: flex; gap: var(--ui-space-2); width: 13rem; margin-block-start: var(--ui-space-2); padding-block-start: var(--ui-space-2); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.ui-reaction-picker__field { flex: 1; min-width: 0; min-height: var(--ui-control-h-sm); padding-inline: var(--ui-space-2); border: var(--ui-border-width) solid var(--ui-border-strong); border-radius: var(--ui-radius-control); background: var(--ui-surface); font-size: max(var(--ui-field-text-min), var(--ui-text-sm)); }
</style>
