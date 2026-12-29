<script setup lang="ts">
// FeedbackShot: the picture that goes along with a report, small beside the words, so that nobody sends
// one unseen. Large, one covers what is nobody's business: the only part that no code can redact. On a phone
// a table of a wide screen is as small as a stamp, so it gets larger there, and a finger covers or moves it.
import { computed, nextTick, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import Dialog from '../../Dialog/Dialog.vue'
import Icon from '../../Icon/Icon.vue'
import { useZoom, type Scale, type Size } from '../../zoom'
import { cover, type Cover } from './describe'

const props = defineProps<{
  /** As it was taken. */
  source: string
  /** As it is sent. */
  covered: string
  /** It comes from before, and something on it could not be covered then. */
  unsure?: boolean | undefined
}>()
/** `unsure`: something is to be black that is not yet. Told at once, for the page may be left the next moment. */
const emit = defineEmits<{ cover: [picture: string]; unsure: [now: boolean]; remove: [] }>()
const { t } = useI18n()

const large = ref(false)
const places = shallowRef<readonly Cover[]>([])
const drawing = ref<Cover>()
/** The last place could not be painted: what goes along would show what somebody wanted to hide. */
const failed = ref(props.unsure)
const layer = ref<HTMLElement | null>(null)
const opener = ref<InstanceType<typeof Button> | null>(null)

// ---- How large ----
const room = ref<HTMLElement | null>(null)
const natural = ref<Size>()
const chosen = ref<Scale>('auto')
/** A finger and a mouse move the picture instead of covering. */
const moves = ref(false)
const zoom = useZoom(room, { chosen, size: () => natural.value, auto: 'whole', pull: () => moves.value })
watch(zoom.beyond, (now) => { if (!now) moves.value = false })
watch(large, (now) => { if (now) { chosen.value = 'auto'; moves.value = false } })
function loaded(event: Event): void {
  const { naturalWidth: width, naturalHeight: height } = event.target as HTMLImageElement
  if (width > 0) natural.value = { width, height }
}
const larger = (): void => { if (zoom.larger.value) void zoom.to(zoom.larger.value) }
async function smaller(): Promise<void> {
  if (zoom.smaller.value) await zoom.to(zoom.smaller.value)
  if (!zoom.beyond.value) await zoom.to('auto')
}
/** Two taps cover two lines, they do not come closer: with one finger only the hand has the gestures of the zoom. */
const touches = computed(() => ({ ...zoom.on, touchstart: (event: TouchEvent) => { if (moves.value || event.touches.length > 1) zoom.on.touchstart(event) } }))

// ---- What is covered ----
/** What one press covers: a name in a table. */
const line = { width: 0.24, height: 0.05 }
const inside = ({ x, y, width, height }: Cover): Cover => {
  const [wide, high] = [Math.min(1, Math.max(0.01, width)), Math.min(1, Math.max(0.01, height))]
  return { x: Math.min(1 - wide, Math.max(0, x)), y: Math.min(1 - high, Math.max(0, y)), width: wide, height: high }
}
function add(place: Cover): void {
  places.value = [...places.value, inside(place)]
}
/** The same by keyboard: Enter lays one down in the middle of what is seen, the arrows push it, with Shift they make it larger or smaller. */
function key(event: KeyboardEvent): void {
  if (event.metaKey || event.ctrlKey || event.altKey) return
  const way = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[event.key]
  if (event.key === 'Enter' || event.key === ' ') add(middle())
  else if (event.key === 'Backspace' || event.key === 'Delete') places.value = places.value.slice(0, -1)
  else if (event.key === '+') larger()
  else if (event.key === '-') void smaller()
  else if (event.key === '0') void zoom.to('auto')
  else if (way) {
    const last = places.value.at(-1)
    if (!last) return
    const [across, down] = [way[0] * 0.02, way[1] * 0.02]
    places.value = [...places.value.slice(0, -1), inside(event.shiftKey ? { ...last, width: last.width + across, height: last.height + down } : { ...last, x: last.x + across, y: last.y + down })]
    void nextTick(() => layer.value?.querySelector('.ui-feedback-shot__place:last-of-type')?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }))
  } else return
  event.preventDefault()
}
function middle(): Cover {
  const [view, whole] = [room.value!.getBoundingClientRect(), layer.value!.getBoundingClientRect()]
  const share = (from: number, to: number, start: number, size: number): number => (size > 0 ? ((Math.max(from, start) + Math.min(to, start + size)) / 2 - start) / size : 0.5)
  return { x: share(view.left, view.right, whole.left, whole.width) - line.width / 2, y: share(view.top, view.bottom, whole.top, whole.height) - line.height / 2, ...line }
}

function at(event: PointerEvent): { x: number; y: number } {
  const { left, top, width, height } = layer.value!.getBoundingClientRect()
  const within = (share: number): number => Math.min(1, Math.max(0, share))
  return { x: within((event.clientX - left) / width), y: within((event.clientY - top) / height) }
}
let stop: (() => void) | undefined
function press(event: PointerEvent): void {
  // A second finger makes it a pinch: the first one covers nothing.
  if (!event.isPrimary) return stop?.()
  if (event.button !== 0 || moves.value) return
  layer.value?.setPointerCapture?.(event.pointerId)
  const from = at(event)
  const move = (now: PointerEvent): void => {
    if (now.pointerId !== event.pointerId) return
    const to = at(now)
    drawing.value = { x: Math.min(from.x, to.x), y: Math.min(from.y, to.y), width: Math.abs(to.x - from.x), height: Math.abs(to.y - from.y) }
  }
  const end = (now: PointerEvent): void => {
    if (now.pointerId !== event.pointerId) return
    // A press without a way covers about one line where it was.
    const drawn = drawing.value
    stop?.()
    if (now.type !== 'pointercancel') add(drawn && drawn.width > 0.004 && drawn.height > 0.004 ? drawn : { x: from.x - line.width / 2, y: from.y - line.height / 2, ...line })
  }
  stop = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', end)
    window.removeEventListener('pointercancel', end)
    drawing.value = undefined
    stop = undefined
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', end)
  window.addEventListener('pointercancel', end)
}

// What is black here is black in what is sent, from the moment it lies there: Escape, X and Done are the same.
const painted = shallowRef(places.value)
const unsure = computed(() => failed.value || places.value !== painted.value)
let painting: Promise<void> | undefined
async function paint(): Promise<void> {
  while (places.value !== painted.value) {
    const now = places.value
    try {
      emit('cover', await cover(props.source, now))
      painted.value = now
      failed.value = false
    } catch {
      // Not covered is not to be taken for covered: the black goes, too, and the picture stays here until another try holds.
      failed.value = true
      places.value = painted.value
    }
  }
}
watch(places, () => { painting ??= paint().finally(() => { painting = undefined }) }, { flush: 'sync' })
watch(unsure, (now) => emit('unsure', now), { flush: 'sync' })
defineExpose({
  /** When everything is painted: whether the picture is as black as somebody wanted it. False: it must not go. */
  settled: async (): Promise<boolean> => {
    await painting
    return !unsure.value
  },
  /** To the Button that opens it. */
  focus: (): void => (opener.value?.$el as HTMLElement | undefined)?.focus(),
})
const place = ({ x, y, width, height }: Cover): Record<string, string> => ({ left: `${x * 100}%`, top: `${y * 100}%`, width: `${width * 100}%`, height: `${height * 100}%` })
</script>

<template>
  <div class="ui-feedback-shot">
    <button type="button" class="ui-feedback-shot__small" :aria-label="t('ui.shotOpen')" @click="large = true"><img :src="covered" :alt="t('ui.screenshotAlt')"></button>
    <div class="ui-feedback-shot__words">
      <p>{{ places.length > 0 ? t('ui.shotCovered', { n: places.length }, places.length) : t('ui.shotTitle') }}</p>
      <p v-if="failed" class="ui-feedback-shot__failed" role="alert">{{ t('ui.shotFailed') }}</p>
      <div>
        <Button ref="opener" size="sm" @click="large = true">{{ t('ui.shotCoverTitle') }}</Button>
        <Button size="sm" variant="ghost" @click="emit('remove')">{{ t('ui.remove') }}</Button>
      </div>
    </div>
    <Dialog v-model="large" size="xl" :title="t('ui.shotCoverTitle')" :description="t('ui.shotCoverHint')" :error="failed ? t('ui.shotFailed') : undefined" :dirty="false">
      <div ref="room" class="ui-feedback-shot__room" v-on="touches">
        <div ref="layer" data-zoomed class="ui-feedback-shot__large" :data-moves="moves || undefined" role="application" tabindex="0" :aria-label="t('ui.shotCoverKeys')" :style="natural ? { inlineSize: `${zoom.width.value}px`, blockSize: `${zoom.height.value}px` } : undefined" @pointerdown="press" @keydown="key">
          <img :src="source" alt="" draggable="false" @load="loaded">
          <span v-for="(one, index) in drawing ? [...places, drawing] : places" :key="index" class="ui-feedback-shot__place" :style="place(one)" />
        </div>
      </div>
      <div class="ui-feedback-shot__tools">
        <Button size="sm" :label="t('ui.zoomOut')" :disabled="!zoom.beyond.value" @click="smaller"><template #icon><Icon name="minus" /></template></Button>
        <Button size="sm" :label="t('ui.zoomIn')" :disabled="!zoom.larger.value" @click="larger"><template #icon><Icon name="plus" /></template></Button>
        <Button size="sm" :aria-pressed="moves" :disabled="!zoom.beyond.value" @click="moves = !moves"><template #icon><Icon name="hand" /></template>{{ t('ui.shotMove') }}</Button>
      </div>
      <template #actions>
        <Button variant="ghost" :disabled="places.length === 0" @click="places = places.slice(0, -1)"><template #icon><Icon name="undo-2" /></template>{{ t('ui.undo') }}</Button>
        <Button variant="primary" @click="large = false">{{ t('ui.done') }}</Button>
      </template>
    </Dialog>
  </div>
</template>

<style scoped>
.ui-feedback-shot { display: flex; align-items: center; gap: var(--ui-space-4); }
.ui-feedback-shot__small { appearance: none; flex: none; inline-size: min(9rem, 32%); padding: 0; border: 1px solid var(--ui-border-strong); border-radius: var(--ui-radius-sm); background: none; overflow: clip; cursor: zoom-in; animation: ui-feedback-shot var(--ui-duration) var(--ui-ease-out); }
/* All of it: what is cut off here would go along unseen. */
.ui-feedback-shot__small > img { display: block; max-inline-size: 100%; max-block-size: 9rem; margin-inline: auto; }
.ui-feedback-shot__small:focus-visible { outline: 2px solid var(--ui-focus); outline-offset: 2px; }
@keyframes ui-feedback-shot { from { opacity: 0; scale: calc(1 - var(--ui-motion) * .04); } }
.ui-feedback-shot__words { display: grid; gap: var(--ui-space-2); min-inline-size: 0; font-size: var(--ui-text-sm); }
.ui-feedback-shot__words > p { margin: 0; }
.ui-feedback-shot__words > .ui-feedback-shot__failed { color: var(--ui-danger); }
.ui-feedback-shot__words > div { display: flex; flex-wrap: wrap; gap: var(--ui-space-1); }
/* A table to work on: the picture in the middle of it, or larger than it and to be scrolled. */
.ui-feedback-shot__room { display: grid; align-items: safe center; justify-items: safe center; block-size: min(56dvh, 40rem); overflow: auto; overscroll-behavior: contain; border-radius: var(--ui-radius-control); background: var(--ui-sunk); }
.ui-feedback-shot__large { position: relative; flex: none; cursor: crosshair; touch-action: none; user-select: none; box-shadow: 0 0 0 1px var(--ui-border); }
.ui-feedback-shot__large[data-moves] { cursor: grab; touch-action: pan-x pan-y; }
.ui-feedback-shot__room[data-pulling] > .ui-feedback-shot__large { cursor: grabbing; }
.ui-feedback-shot__large:focus-visible { outline: 2px solid var(--ui-focus); outline-offset: -2px; }
.ui-feedback-shot__large > img { display: block; inline-size: 100%; block-size: 100%; -webkit-user-drag: none; }
.ui-feedback-shot__place { position: absolute; background: black; }
.ui-feedback-shot__tools { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: var(--ui-space-2); margin-block-start: var(--ui-space-3); }
</style>
