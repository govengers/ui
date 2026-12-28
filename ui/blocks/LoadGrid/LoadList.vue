<script setup lang="ts">
// LoadList: what stands in one cell, by name. Opens at the sum: a short thing in the strip has no room for its
// name, and none for a finger.
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../../Icon/Icon.vue'
import { follow } from '../../place'
import type { Cell, LoadItem } from './load'

const props = defineProps<{ cell: Cell; /** The sum that was pressed. */ anchor: HTMLElement; title: string; line: string; over?: string | undefined; say: (amount: number, unit?: boolean) => string }>()
const emit = defineEmits<{ close: []; choose: [item: LoadItem] }>()
const { t } = useI18n()
const panel = ref<HTMLElement | null>(null)
let leave = (): void => {}
const close = (): void => panel.value?.hidePopover?.()
onMounted(() => {
  if (!panel.value) return
  panel.value.showPopover?.()
  leave = follow(() => props.anchor, panel.value, () => ({ align: 'start' }), close)
  panel.value.querySelector('button')?.focus({ preventScroll: true })
})
onBeforeUnmount(() => leave())
function onToggle(event: Event): void {
  if ((event as ToggleEvent).newState !== 'closed') return
  leave()
  emit('close')
}
/** First it goes, then the card of what was chosen comes: the focus is back at the sum before that takes it. */
function choose(item: LoadItem): void {
  close()
  emit('choose', item)
}
const sign = (item: LoadItem) => (item.problem !== undefined ? item.icon ?? 'triangle-exclamation-point' : item.fixed ? 'lock' : item.state === 'done' ? 'check' : item.icon)
</script>

<template>
  <div ref="panel" popover="auto" class="ui-load__list ui-panel" role="dialog" :aria-label="title" @toggle="onToggle">
    <p class="ui-load__list-title">{{ title }}</p>
    <p class="ui-load__list-line">{{ line }}<span v-if="over" data-problem>{{ over }}</span></p>
    <ul>
      <li v-for="{ item } in cell.parts" :key="item.id">
        <button type="button" @click="choose(item)">
          <span class="ui-load__list-name"><Icon v-if="sign(item)" :name="sign(item)!" size="sm" :label="item.state === 'done' && !item.fixed ? t('ui.lanesDone') : undefined" />{{ item.label }}</span><span class="ui-load__list-amount">{{ say(item.amount, true) }}</span>
        </button>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.ui-load__list { position: fixed; inset: auto; inline-size: min(20rem, calc(100vw - var(--ui-space-4))); max-block-size: 24rem; margin: 0; padding: var(--ui-space-3); overflow: auto; background: var(--ui-raised); border: var(--ui-border-width) solid var(--ui-raised-line); border-radius: var(--ui-radius-card); box-shadow: var(--ui-shadow-md); color: var(--ui-ink); font-size: var(--ui-text-sm); line-height: var(--ui-leading); }
.ui-load__list-title { font-weight: var(--ui-weight-semibold); }
.ui-load__list-line { display: flex; gap: var(--ui-space-3); color: var(--ui-ink-2); }
.ui-load__list-line > [data-problem] { color: var(--ui-danger); font-weight: var(--ui-weight-medium); }
ul { margin: var(--ui-space-2) calc(-1 * var(--ui-space-1)) 0; padding: 0; list-style: none; }
button { display: flex; align-items: baseline; justify-content: space-between; gap: var(--ui-space-4); inline-size: 100%; min-block-size: var(--ui-control-h-sm); padding: var(--ui-space-1); background: none; border: 0; border-radius: var(--ui-radius-sm); color: inherit; text-align: start; }
@media (hover: hover) { button:hover { background: var(--ui-surface-2); } }
@media (pointer: coarse) { button { min-block-size: var(--ui-touch-min); align-items: center; } }
.ui-load__list-name { display: flex; align-items: baseline; gap: var(--ui-space-2); min-inline-size: 0; unicode-bidi: plaintext; }
.ui-load__list-name > :deep(svg) { flex: none; align-self: center; }
.ui-load__list-amount { flex: none; unicode-bidi: plaintext; color: var(--ui-ink-2); font-family: var(--ui-font-figures); }
</style>
