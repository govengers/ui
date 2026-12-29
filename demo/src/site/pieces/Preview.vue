<script setup lang="ts">
// The first example of a piece as a picture that is alive: the real component in the look on the
// screen, made to fit, out of reach for mouse, keyboard and screen reader. It is made when it comes
// near the screen. What opens a panel by itself gets a document of its own, or the panel would
// leave the picture: open popovers lie over the whole page.
import { computed, defineAsyncComponent, getCurrentInstance, nextTick, onBeforeUnmount, onErrorCaptured, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { previews } from 'virtual:previews'
import Skeleton from '../../../../ui/Skeleton/Skeleton.vue'
import { density, preset, theme } from '../../presets'
import { stageAddress, type ToStage } from './stage-frame'
import type { Entry } from './types'
import { provideOwnRouter } from './own-router'
import { later, whenNear } from './queue'
import './quiet'
import { wantsRoom } from './room'
import { drawnBy } from './within'

const props = withDefaults(defineProps<{
  entry: Entry
  /** The width the piece is laid out in before it is made to fit. */
  width?: number | undefined
}>(), { width: undefined })

provideOwnRouter(`/${props.entry.path}`)

const frame = ref<HTMLElement>()
const inner = ref<HTMLElement>()
const state = ref<'waiting' | 'here' | 'framed' | 'failed'>('waiting')
/** It is asked for: from now on an empty picture is one that loads. */
const asked = ref(false)
const loaded = ref(false)
const view = shallowRef<ReturnType<typeof defineAsyncComponent>>()
/** What the picture does not show at once would jump in later: it appears when it is laid out. */
const settled = ref(false)
const fit = ref<{ scale: number, top: boolean, height?: string | undefined, up?: string | undefined }>({ scale: 1, top: false })
const self = getCurrentInstance()!
/** The box of a document in the picture, before it is made to fit. */
const page = ref<Record<string, string>>({})
/** The width it is laid out in: a table keeps its columns, a field is as wide as in a form, a badge as wide as it is. */
const measured = ref<number>()
const layout = computed(() => props.width ?? measured.value ?? (props.entry.tier === 'page' ? 1120 : props.entry.wide ? (window.innerWidth < 640 ? 420 : 840) : props.entry.name === 'NumberField' ? 480 : props.entry.group === 'Input' || props.entry.name === 'ProgressBar' ? 340 : undefined))

let cancel = (): void => {}
let again = 0

function measure(): void {
  const outer = frame.value
  const box = inner.value
  if (!outer || !box) return
  const whole = props.entry.tier === 'page'
  const pad = whole || box.querySelector(':scope > .frame:not(.low)') ? 0 : 2 * Number.parseFloat(getComputedStyle(outer).getPropertyValue('--preview-pad') || '1.25') * Number.parseFloat(getComputedStyle(document.documentElement).fontSize)
  const room = { width: outer.clientWidth - pad, height: outer.clientHeight - pad }
  const across = Math.min(1, room.width / box.offsetWidth)
  const least = outer.clientWidth < 200 ? 0.4 : 0.66
  // A page, a table and a chart fill the width and run out at the bottom, unless a little smaller they
  // are there whole. Anything else is shown whole, down to two thirds of its size: beyond that its
  // upper part says more than a stamp.
  const scale = whole || (props.entry.wide && room.height / box.offsetHeight < least) ? across : Math.min(across, Math.max(room.height / box.offsetHeight, least))
  // A page gets the height of a window, so what sticks to its lower edge does so in the picture.
  const top = whole || box.offsetHeight * scale > room.height + 1
  fit.value = { scale, top, height: whole ? `${outer.clientHeight / scale}px` : undefined, up: top && !whole ? up(box, scale, room.height) : undefined }
}
/** What runs out at the bottom goes up until the piece itself is in the picture, wherever the example puts it. */
function up(box: HTMLElement, scale: number, room: number): string | undefined {
  const { top } = box.getBoundingClientRect()
  const places = drawnBy(props.entry.name, self.subTree).map(element => element.getBoundingClientRect()).filter(({ height }) => height > 0).map(place => ({ start: place.top - top, end: place.bottom - top }))
  const [first] = places
  if (!first || places.some(({ end }) => end <= room) || first.start < room / 3) return undefined
  return `${-Math.min(box.offsetHeight * scale - room, first.end - room + (room - (first.end - first.start)) / 3)}px`
}
const sizes = new ResizeObserver(measure)

async function make(): Promise<void> {
  const load = previews[props.entry.path]
  if (!load) return
  if (props.entry.alone || props.entry.behind || beside.value) return give()
  try {
    const { default: component } = await load()
    view.value = component as typeof view.value
    state.value = 'here'
    await nextTick()
    if (!frame.value || !inner.value) return
    if (!layout.value && wantsRoom(inner.value, '30rem')) measured.value = 480
    sizes.observe(frame.value)
    sizes.observe(inner.value)
    measure()
    requestAnimationFrame(() => { settled.value = true; look() })
    again = window.setTimeout(look, 600)
  } catch (error) { console.error(error); state.value = 'failed' }
}
/** What stands beside something else is the picture, given a window as wide as it asks for: the record beside its list, the panel of a picker whose example opens it by itself. */
const beside = computed(() => props.entry.name === 'DetailDrawer' || (props.entry.group === 'Input' && props.entry.wide && props.entry.opens))
/** Panels that opened by themselves. A field is told by itself, without its calendar; of anything else the panel is the picture. */
function look(): void {
  if (state.value === 'here' && props.entry.group !== 'Input' && inner.value?.querySelector(':popover-open, dialog:modal')) give()
}
function give(): void {
  view.value = undefined
  state.value = 'framed'
  void nextTick(() => {
    if (!frame.value) return
    const { clientWidth, clientHeight } = frame.value
    // A dialog needs a window around it, a list that is open its own height below the field.
    // In a narrow place it is laid out as on a phone, and can be read.
    const width = Math.max(clientWidth, props.width ? 480 : (beside.value || (props.entry.behind && props.entry.wide)) && window.innerWidth >= 640 ? 1000 : beside.value || props.entry.behind || props.entry.alone ? 480 : 640)
    page.value = { width: `${width}px`, height: `${(clientHeight * width) / clientWidth}px`, scale: String(clientWidth / width) }
  })
}
onErrorCaptured(error => { console.error(error); state.value = 'failed'; return false })
onMounted(() => { cancel = whenNear(frame.value!, () => { asked.value = true; cancel = later(() => void make()) }) })
onBeforeUnmount(() => { cancel(); clearTimeout(again); sizes.disconnect() })
watch([preset, density], () => nextTick(measure))

/** The address it opens at. A new look is told to it: another address would load it again and add a step to the Back button. */
const address = stageAddress(import.meta.env.BASE_URL, { piece: props.entry.path, example: 0, look: preset.value, theme: theme.value, density: density.value, open: true })
const inside = useTemplateRef<HTMLIFrameElement>('document')
function tell(): void {
  inside.value?.contentWindow?.postMessage({ to: 'stage', state: { look: preset.value, theme: theme.value, density: density.value } } satisfies ToStage, location.origin)
}
watch([preset, theme, density], tell)
</script>

<template>
  <div ref="frame" class="preview" inert aria-hidden="true" :data-top="(state === 'here' && fit.top) || undefined" :data-page="entry.tier === 'page' || undefined">
    <iframe v-if="state === 'framed'" ref="document" class="document" :src="address" :style="page" title="" @load="loaded = true; tell()" loading="lazy" tabindex="-1" />
    <div v-else-if="state === 'here'" ref="inner" class="inner" :data-settled="settled || undefined" :style="{ width: layout ? `${layout}px` : undefined, height: fit.height, '--_scale': fit.scale, '--_up': fit.up }">
      <component :is="view" />
    </div>
    <p v-if="state === 'failed'" class="failed">No picture of it. The page has the example.</p>
    <Skeleton v-else-if="asked && !(state === 'here' ? settled : loaded)" class="loads" :lines="3" />
  </div>
</template>

<style scoped>
.preview { --_pad: var(--preview-pad, 1.25rem); position: relative; overflow: clip; content-visibility: auto; contain-intrinsic-size: auto 15rem; }
/* In the middle; what is taller than the picture starts at the top and runs out at the bottom. Its
   transform also holds what is `position: fixed` inside the picture, and what sticks stops at its edge, not at the bar of the site. */
.inner { --ui-sticky-top: 0px; position: absolute; top: 50%; left: 50%; width: max-content; max-width: 30rem; transform: translate(-50%, -50%) scale(var(--_scale)); }
/* A panel lies over the whole page, not in the picture. */
.inner :deep([popover]) { display: none !important; }
.inner[style*="width"] { max-width: none; }
/* What sticks to the window has its place here instead: the box is its window, and as high as all of it. */
.preview:not([data-page]) .inner { box-sizing: content-box; padding: 0.25rem; overflow: hidden; }
.preview[data-top] .inner { top: var(--_pad); transform: translate(-50%, var(--_up, 0)) scale(var(--_scale)); transform-origin: 50% 0; }
/* A box of its own (a window, a sheet of paper) is the picture, not a second one in it. */
.preview:is([data-page], :has(> .inner > .frame:not(.low))) { --_pad: 0px; }
.preview:not([data-page]) .inner:has(> .frame:not(.low)) { padding: 0; }
.inner > :deep(.frame:not(.low)) { border: 0; border-radius: 0; }
.preview[data-page] .inner { overflow: hidden; }
.inner:not([data-settled]) { visibility: hidden; }
.failed, .loads { position: absolute; inset: 0; display: grid; align-content: center; gap: var(--ui-space-3); padding: var(--ui-space-6); }
.failed { color: var(--ui-muted); font-size: var(--ui-text-sm); text-align: center; }
.document { position: absolute; top: 0; left: 0; max-width: none; border: 0; transform-origin: 0 0; }
</style>
