<script setup lang="ts">
// FeedbackShot: the picture that goes along with a report, small beside the words, so that nobody sends
// one unseen. Large, one covers what is nobody's business: the only part that no code can redact.
import { ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import Dialog from '../../Dialog/Dialog.vue'
import Icon from '../../Icon/Icon.vue'
import { cover, type Cover } from './describe'

const props = defineProps<{
  /** As it was taken. */
  source: string
  /** As it is sent. */
  covered: string
}>()
const emit = defineEmits<{ cover: [picture: string]; remove: [] }>()
const { t } = useI18n()

const large = ref(false)
const places = shallowRef<readonly Cover[]>([])
const drawing = ref<Cover>()
const failed = ref(false)
const layer = ref<HTMLElement | null>(null)

/** What one press covers: a name in a table. */
const line = { width: 0.24, height: 0.05 }
const inside = ({ x, y, width, height }: Cover): Cover => {
  const [wide, high] = [Math.min(1, Math.max(0.01, width)), Math.min(1, Math.max(0.01, height))]
  return { x: Math.min(1 - wide, Math.max(0, x)), y: Math.min(1 - high, Math.max(0, y)), width: wide, height: high }
}
function add(place: Cover): void {
  places.value = [...places.value, inside(place)]
}
/** The same by keyboard: Enter lays one down, the arrows push it, with Shift they make it larger or smaller. */
function key(event: KeyboardEvent): void {
  if (event.key === 'Enter' || event.key === ' ') add({ x: 0.5 - line.width / 2, y: 0.5 - line.height / 2, ...line })
  else if (event.key === 'Backspace' || event.key === 'Delete') places.value = places.value.slice(0, -1)
  else {
    const way = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[event.key]
    const last = places.value.at(-1)
    if (!way || !last || event.metaKey || event.ctrlKey || event.altKey) return
    const [across, down] = [way[0] * 0.02, way[1] * 0.02]
    places.value = [...places.value.slice(0, -1), inside(event.shiftKey ? { ...last, width: last.width + across, height: last.height + down } : { ...last, x: last.x + across, y: last.y + down })]
  }
  event.preventDefault()
}

function at(event: PointerEvent): { x: number; y: number } {
  const { left, top, width, height } = layer.value!.getBoundingClientRect()
  const within = (share: number): number => Math.min(1, Math.max(0, share))
  return { x: within((event.clientX - left) / width), y: within((event.clientY - top) / height) }
}
function press(event: PointerEvent): void {
  if (event.button !== 0 || !event.isPrimary) return
  layer.value?.setPointerCapture?.(event.pointerId)
  const from = at(event)
  const move = (now: PointerEvent): void => {
    const to = at(now)
    drawing.value = { x: Math.min(from.x, to.x), y: Math.min(from.y, to.y), width: Math.abs(to.x - from.x), height: Math.abs(to.y - from.y) }
  }
  const end = (event: PointerEvent): void => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', end)
    window.removeEventListener('pointercancel', end)
    // A press without a way covers about one line where it was.
    const drawn = drawing.value
    if (event.type !== 'pointercancel') add(drawn && drawn.width > 0.004 && drawn.height > 0.004 ? drawn : { x: from.x - line.width / 2, y: from.y - line.height / 2, ...line })
    drawing.value = undefined
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', end)
  window.addEventListener('pointercancel', end)
}

// What is black here is black in what is sent, from the moment it lies there: Escape, X and Done are the same.
let painted = places.value
let painting: Promise<void> | undefined
async function paint(): Promise<void> {
  while (places.value !== painted) {
    const now = places.value
    try {
      emit('cover', await cover(props.source, now))
      painted = now
      failed.value = false
    } catch {
      // Not covered is not to be taken for covered: the black goes, too.
      places.value = painted
      failed.value = true
    }
  }
}
watch(places, () => { painting ??= paint().finally(() => { painting = undefined }) })
/** Another picture: what was black on the last one says nothing about it. */
watch(() => props.source, () => { painted = places.value = [] })
defineExpose({
  /** When the picture is as black as it looks. */
  settled: (): Promise<void> => painting ?? Promise.resolve(),
})
const place = ({ x, y, width, height }: Cover): Record<string, string> => ({ left: `${x * 100}%`, top: `${y * 100}%`, width: `${width * 100}%`, height: `${height * 100}%` })
</script>

<template>
  <div class="ui-feedback-shot">
    <button type="button" class="ui-feedback-shot__small" :aria-label="t('ui.shotOpen')" @click="large = true"><img :src="covered" :alt="t('ui.screenshotAlt')"></button>
    <div class="ui-feedback-shot__words">
      <p>{{ places.length > 0 ? t('ui.shotCovered', { n: places.length }, places.length) : t('ui.shotTitle') }}</p>
      <div>
        <Button size="sm" @click="large = true">{{ t('ui.shotCover') }}</Button>
        <Button size="sm" variant="ghost" @click="emit('remove')">{{ t('ui.remove') }}</Button>
      </div>
    </div>
    <Dialog v-model="large" size="xl" :title="t('ui.shotCoverTitle')" :description="t('ui.shotCoverHint')" :error="failed ? t('ui.shotFailed') : undefined" :dirty="false">
      <div ref="layer" class="ui-feedback-shot__large" role="application" tabindex="0" :aria-label="t('ui.shotCoverKeys')" @pointerdown.prevent="press" @keydown="key">
        <img :src="source" alt="" draggable="false">
        <span v-for="(one, index) in drawing ? [...places, drawing] : places" :key="index" class="ui-feedback-shot__place" :style="place(one)" />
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
.ui-feedback-shot__small > img { display: block; inline-size: 100%; max-block-size: 9rem; object-fit: cover; object-position: top; }
.ui-feedback-shot__small:focus-visible { outline: 2px solid var(--ui-focus); outline-offset: 2px; }
@keyframes ui-feedback-shot { from { opacity: 0; scale: calc(1 - var(--ui-motion) * .04); } }
.ui-feedback-shot__words { display: grid; gap: var(--ui-space-2); min-inline-size: 0; font-size: var(--ui-text-sm); }
.ui-feedback-shot__words > p { margin: 0; }
.ui-feedback-shot__words > div { display: flex; flex-wrap: wrap; gap: var(--ui-space-1); }
.ui-feedback-shot__large { position: relative; inline-size: fit-content; max-inline-size: 100%; margin-inline: auto; cursor: crosshair; touch-action: none; user-select: none; box-shadow: 0 0 0 1px var(--ui-border); }
.ui-feedback-shot__large:focus-visible { outline: 2px solid var(--ui-focus); outline-offset: 2px; }
.ui-feedback-shot__large > img { display: block; max-inline-size: 100%; max-block-size: 60dvh; }
.ui-feedback-shot__place { position: absolute; background: black; }
</style>
