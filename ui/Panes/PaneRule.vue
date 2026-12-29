<script setup lang="ts">
// The line between two panes, which is dragged: by mouse, finger or keys. A double press goes back to
// the width the pane begins with. Where the pane can be put away, dragging it far below its least does
// that, and so does Enter.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps<{
  /** Of the pane whose width it is. */
  pane: string
  controls: string
  side: 'list' | 'side'
  /** In rem. */
  value: number
  min: number
  max: number
  folds: boolean
}>()
const emit = defineEmits<{
  /** On its way, in rem; 0 is put away. */
  drag: [width: number]
  /** This is it, or `undefined`: as it was. */
  drop: [width: number | undefined]
  /** The width it begins with. */
  reset: []
}>()
const { t } = useI18n()

const rem = (): number => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
const pixels = (width: number): number => Math.round(width * rem())
const said = computed(() => t('ui.panePixels', { n: pixels(props.value) }))
/** 1 where the pane gets wider to the right. */
const way = (from: Element): number => ((props.side === 'list') === (getComputedStyle(from).direction === 'ltr') ? 1 : -1)
const within = (width: number): number => Math.min(props.max, Math.max(props.min, width))

let from: { x: number; width: number; way: number; now: number | undefined } | undefined
const dragging = ref(false)
let pressed = -1000

function down(event: PointerEvent): void {
  if (event.button !== 0) return
  const rule = event.currentTarget as HTMLElement
  rule.setPointerCapture(event.pointerId)
  dragging.value = true
  from = { x: event.clientX, width: props.value, way: way(rule), now: undefined }
}
function move(event: PointerEvent): void {
  if (!from) return
  const by = event.clientX - from.x
  // A hand is never quite still.
  if (from.now === undefined && Math.abs(by) < 3) return
  const width = from.width + from.way * by / rem()
  from.now = props.folds && width < props.min / 2 ? 0 : within(width)
  emit('drag', from.now)
}
function up(event: PointerEvent): void {
  if (!from) return
  const { now } = from
  from = undefined
  dragging.value = false
  if (event.type === 'pointercancel') return emit('drop', undefined)
  if (now !== undefined) return emit('drop', now)
  const twice = event.timeStamp - pressed < 400
  pressed = twice ? -1000 : event.timeStamp
  if (twice) emit('reset')
}
function key(event: KeyboardEvent): void {
  if (event.ctrlKey || event.metaKey || event.altKey) return
  if (event.key === 'Escape' && from) {
    from = undefined
    dragging.value = false
    emit('drop', undefined)
  } else if (event.key === 'Enter') {
    if (props.folds) emit('drop', 0)
    else emit('reset')
  } else {
    const step = (event.shiftKey ? 4 : 1) * way(event.currentTarget as Element)
    const to = { ArrowRight: props.value + step, ArrowLeft: props.value - step, Home: props.min, End: props.max }[event.key]
    if (to === undefined) return
    emit('drop', within(to))
  }
  event.preventDefault()
  event.stopPropagation()
}
</script>

<template>
  <div class="ui-pane-rule" role="separator" tabindex="0" aria-orientation="vertical" :aria-label="t('ui.paneWidth', { pane })" :aria-controls="controls" :aria-valuenow="pixels(value)" :aria-valuemin="folds ? 0 : pixels(min)" :aria-valuemax="pixels(max)" :aria-valuetext="said"
    :data-side="side" :data-dragging="dragging || undefined" @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="up" @keydown="key" />
</template>

<style scoped>
/* The line itself is the edge of the pane; this is what one gets hold of, and the line when it is held. */
.ui-pane-rule {
  /* How much of it lies before the line: hardly any, there the pane before it has its scrollbar; after it there is only margin. */
  --_off: calc(var(--ui-space-1) - 1px);
  --_w: min(var(--ui-space-6), var(--_off) + var(--_p));
  position: absolute;
  z-index: 3;
  inset-block: 0;
  width: var(--_w);
  cursor: col-resize;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  outline: none;
}
.ui-pane-rule[data-side="list"] { inset-inline-start: calc(var(--_list) - var(--_off)); }
.ui-pane-rule[data-side="side"] { inset-inline-end: calc(var(--_side) + var(--_off) - var(--_w)); }
.ui-pane-rule::before { content: ""; position: absolute; inset-block: 0; inset-inline-start: calc(var(--_off) - 1px); border-inline-start: 2px solid var(--ui-border-strong); opacity: 0; transition: opacity var(--ui-duration-fast) var(--ui-ease-out); }
@media (hover: hover) { .ui-pane-rule:hover::before { opacity: 1; transition-delay: var(--ui-duration-fast); } }
.ui-pane-rule:is(:focus-visible, [data-dragging])::before { opacity: 1; border-color: var(--ui-focus); transition: none; }
/* A finger sees where to take it, in the middle; above and below it the panes scroll. */
@media (pointer: coarse) {
  .ui-pane-rule { --_w: var(--ui-touch-min); --_off: calc(var(--_w) / 2); inset-block: calc(50% - var(--ui-space-8)) auto; height: var(--ui-space-16); }
  .ui-pane-rule::before { inset-block: var(--ui-space-3); inset-inline-start: calc(50% - var(--ui-space-1) / 2); width: var(--ui-space-1); border: 0; border-radius: var(--ui-radius-pill); background: var(--ui-border-strong); opacity: 1; }
  .ui-pane-rule:is(:focus-visible, [data-dragging])::before { background: var(--ui-focus); }
}
@media print { .ui-pane-rule { display: none; } }
</style>
