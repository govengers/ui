<script setup lang="ts">
// LoadCard: the small card at a thing. At rest what it is; pressed, also what can be done with it; in the
// hand, and when it went back, why it may not stand there.
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import { follow, type Box } from '../../place'
import type { LoadItem } from './load'

const props = defineProps<{
  item: LoadItem | undefined
  mode: 'rest' | 'pressed' | 'hand' | 'refused'
  /** What it says under the name: the amount and the state, or the place it would have. */
  line: string
  refused?: string | undefined
  /** The next period: the one move that needs no choice. */
  onward?: string | undefined
  /** What would be too much there. */
  tooMuch?: string | undefined
  /** Who has room for it. */
  room?: string | undefined
  opens: boolean
  movable: boolean
  anchor: () => Element | Box | null
}>()
const emit = defineEmits<{ close: []; open: []; plan: []; onward: [] }>()
defineSlots<{ default?: (props: { item: LoadItem }) => unknown }>()
const { t } = useI18n()
const panel = ref<HTMLElement | null>(null)
let leave = (): void => {}

watch(() => props.item && `${props.mode} ${props.item.id} ${props.refused !== undefined && props.mode === 'refused' ? props.refused : ''}`, async (now) => {
  leave()
  if (now === undefined) return
  await nextTick()
  if (!panel.value) return
  if (!panel.value.matches(':popover-open')) panel.value.showPopover?.()
  leave = follow(props.anchor, panel.value, () => ({ placement: props.mode === 'pressed' ? 'bottom' : 'top', align: 'start', gap: 6 }), () => { if (props.mode === 'pressed') close() })
  if (props.mode === 'pressed') panel.value.querySelector<HTMLElement>('button')?.focus({ preventScroll: true })
}, { immediate: true, flush: 'post' })
onBeforeUnmount(() => leave())

const close = (): void => panel.value?.hidePopover?.()
function onToggle(event: Event): void {
  if ((event as ToggleEvent).newState !== 'closed' || props.mode !== 'pressed') return
  leave()
  emit('close')
}
/** First the card goes, then what it does: the focus is back at the thing before a dialog takes it. */
function act(what: 'open' | 'plan' | 'onward'): void {
  close()
  if (what === 'open') emit('open')
  else if (what === 'plan') emit('plan')
  else emit('onward')
}
</script>

<template>
  <div
    v-if="item" :key="mode === 'pressed' ? 'pressed' : 'told'" ref="panel" :popover="mode === 'pressed' ? 'auto' : 'manual'" class="ui-load__card ui-panel" :data-mode="mode" :role="mode === 'pressed' ? 'dialog' : mode === 'refused' ? 'alert' : undefined"
    :aria-label="mode === 'pressed' ? item.label : undefined" :aria-hidden="mode === 'rest' || mode === 'hand' || undefined" @toggle="onToggle"
  >
    <p class="ui-load__card-name">{{ item.label }}</p>
    <p v-if="mode !== 'refused'" class="ui-load__card-line">{{ line }}</p>
    <p v-if="refused !== undefined" class="ui-load__card-problem"><Icon name="ban" size="sm" />{{ refused }}</p>
    <template v-if="mode === 'rest' || mode === 'pressed'">
      <p v-if="item.note" class="ui-load__card-line">{{ item.note }}</p>
      <p v-if="typeof item.fixed === 'string'" class="ui-load__card-line">{{ item.fixed }}</p>
      <p v-if="item.problem" class="ui-load__card-problem"><Icon :name="item.icon ?? 'triangle-exclamation-point'" size="sm" />{{ item.problem }}</p>
      <slot :item="item" />
    </template>
    <p v-if="mode === 'pressed' && room" class="ui-load__card-line">{{ room }}</p>
    <div v-if="mode === 'pressed' && (movable || opens)" class="ui-load__card-acts">
      <Button v-if="movable" size="sm" @click="act('plan')">{{ t('ui.loadPlan') }}</Button>
      <Button v-if="movable && onward" size="sm" :aria-label="[t('ui.loadTo', { period: onward }), tooMuch].filter(Boolean).join(', ')" class="ui-load__card-onward" @click="act('onward')"><template #icon><Icon name="arrow-right" /></template>{{ onward }}<span v-if="tooMuch" class="ui-load__card-much">{{ tooMuch }}</span></Button>
      <Button v-if="opens" size="sm" :variant="movable ? 'ghost' : 'secondary'" @click="act('open')">{{ t('ui.lanesOpen') }}</Button>
    </div>
  </div>
</template>

<style scoped>
.ui-load__card { position: fixed; inset: auto; max-inline-size: min(22rem, calc(100vw - var(--ui-space-4))); margin: 0; padding: var(--ui-space-2) var(--ui-space-3); background: var(--ui-raised); border: var(--ui-border-width) solid var(--ui-raised-line); border-radius: var(--ui-radius-control); box-shadow: var(--ui-shadow-md); color: var(--ui-ink); font-size: var(--ui-text-sm); line-height: var(--ui-leading); }
.ui-load__card[aria-hidden] { pointer-events: none; }
.ui-load__card[data-mode="pressed"] { padding: var(--ui-space-3); }
/* A name keeps its order where the page runs the other way. */
.ui-load__card > p { unicode-bidi: plaintext; text-align: start; }
.ui-load__card-name { font-weight: var(--ui-weight-semibold); }
.ui-load__card-line { color: var(--ui-ink-2); }
.ui-load__card-problem { display: flex; gap: var(--ui-space-2); color: var(--ui-danger); }
.ui-load__card-problem > :deep(svg) { flex: none; margin-block-start: calc((1lh - var(--ui-icon-sm)) / 2); }
[dir="rtl"] .ui-load__card-onward :deep(svg) { scale: -1 1; }
.ui-load__card-much { margin-inline-start: var(--ui-space-2); color: var(--ui-danger); font-weight: var(--ui-weight-normal); }
.ui-load__card-acts { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); margin-block-start: var(--ui-space-3); }
</style>
