<script setup lang="ts">
// PageSheet: one page, or the running text of all of them, with what is marked on it. It finds the
// places of the marks, tells which one the pointer is on, and takes the point a note is put at.
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../../Icon/Icon.vue'
import MarkLayer from './MarkLayer.vue'
import { boxIn, cornerOf, markAt, type Box, type PageMark, type PlacedMark } from './pages'

const props = defineProps<{
  number: number
  /** Which document it is of: the marks of another one come in with its words, also where they are called the same. */
  doc?: string | number | undefined
  marks: readonly PageMark[]
  hits: readonly { box: Box; now: boolean }[]
  lit?: string | undefined
  /** Somebody is about to put a note here: where the target stands, or undefined on the pages it is not on. */
  aim?: { x: number; y: number } | undefined
  placing?: boolean | undefined
  searched?: boolean | undefined
}>()
const emit = defineEmits<{
  light: [id: string | undefined]
  press: [id: string]
  /** `byKey`: the pointer does not hold it, so it may leave what is seen of the page. */
  aim: [at: { x: number; y: number }, byKey: boolean]
  put: [at: { x: number; y: number }]
  cancel: []
  /** The page has another size, another face or other words: what stands where has to be looked up again. */
  moved: []
}>()
defineSlots<{ default?: () => unknown }>()

const { t } = useI18n()
const root = ref<HTMLElement | null>(null)

// Marks on a drawn page are its elements with `data-mark`: measured again whenever something in it changes.
/** Words are marked as far as their letters go, not the whole line they stand in. */
function rectOf(element: HTMLElement): DOMRect {
  if (element.childElementCount > 0 || !element.firstChild) return element.getBoundingClientRect()
  const range = document.createRange()
  range.selectNodeContents(element)
  return range.getBoundingClientRect()
}
const drawn = shallowRef<PlacedMark[]>([])
function measure(): void {
  const outer = root.value?.getBoundingClientRect()
  if (!root.value || !outer || outer.width === 0) return
  const elements = [...root.value.querySelectorAll<HTMLElement>('[data-mark]')]
  drawn.value = props.marks.filter(({ box, at }) => !box && !at).flatMap((mark) => elements
    .filter(({ dataset }) => dataset['mark'] === mark.id)
    .map((element) => ({ mark, page: props.number, box: boxIn(outer, rectOf(element)) })))
}
function moved(): void {
  measure()
  emit('moved')
}
const placed = computed(() => [...drawn.value, ...props.marks.flatMap((mark) => (mark.box && mark.page === props.number ? [{ mark, page: props.number, box: mark.box }] : []))])
const pins = computed(() => props.marks.filter(({ at }) => at).map((mark, index) => ({ mark, sign: mark.sign ?? String(index + 1) })).filter(({ mark }) => mark.page === props.number))

let changed: MutationObserver | undefined
let sized: ResizeObserver | undefined
onMounted(() => {
  measure()
  if (!root.value) return
  changed = typeof MutationObserver === 'undefined' ? undefined : new MutationObserver((records) => {
    if (records.some(({ target }) => !(target instanceof Element ? target : target.parentElement)?.closest('.ui-marks'))) moved()
  })
  changed?.observe(root.value, { childList: true, characterData: true, subtree: true })
  sized = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(moved)
  sized?.observe(root.value)
  // The typeface of the paper comes after its words: the lines break anew, and nothing else tells of it.
  document.fonts?.addEventListener('loadingdone', moved)
})
watch(() => props.marks, measure, { flush: 'post' })
onBeforeUnmount(() => { changed?.disconnect(); sized?.disconnect(); document.fonts?.removeEventListener('loadingdone', moved) })

const within = (share: number): number => Math.min(1, Math.max(0, share))
function shares(event: MouseEvent): { x: number; y: number } {
  const { left, top, width, height } = root.value!.getBoundingClientRect()
  return { x: within((event.clientX - left) / width), y: within((event.clientY - top) / height) }
}
/** What a finger needs to meet, in px; a figure in print is a third of it. */
const finger = 44
/** What the pointer is on. A pin lies on top and speaks for itself. */
const over = ref<string>()
function move(event: PointerEvent): void {
  if (props.placing) return emit('aim', shares(event), false)
  if (event.pointerType === 'touch' || (event.target as Element).closest('.ui-marks')) return
  const { x, y } = shares(event)
  const id = markAt(placed.value, x, y)?.mark.id
  if (id === over.value) return
  over.value = id
  emit('light', id)
}
function leave(): void {
  if (over.value === undefined) return
  over.value = undefined
  emit('light', undefined)
}
function click(event: MouseEvent): void {
  // A link on the page is a link, and Retry on one that did not load is no place for a note.
  if ((event.target as Element).closest('a[href], button, input, select, textarea, label')) return
  if (props.placing) return emit('put', shares(event))
  // Marking a text ends with a click, too.
  if (String(document.getSelection() ?? '') !== '') return
  const { x, y } = shares(event)
  const { width, height } = root.value!.getBoundingClientRect()
  const hit = markAt(placed.value, x, y, undefined, (event as PointerEvent).pointerType === 'touch' ? { width: finger / width, height: finger / height } : undefined)
  if (hit) emit('press', hit.mark.id)
}

const steps: Partial<Record<string, readonly [number, number]>> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
function key(event: KeyboardEvent): void {
  if (!props.aim) return
  const step = steps[event.key]
  if (step) {
    const by = event.shiftKey ? 0.1 : 0.01
    emit('aim', { x: within(props.aim.x + step[0] * by), y: within(props.aim.y + step[1] * by) }, true)
  } else if (event.key === 'Enter' || event.key === ' ') emit('put', props.aim)
  else if (event.key === 'Escape') emit('cancel')
  else return
  event.preventDefault()
  event.stopPropagation()
}
const target = ref<HTMLButtonElement | null>(null)
watch(target, (button) => button?.focus({ preventScroll: true }), { flush: 'post' })
defineExpose({ root })
</script>

<template>
  <div ref="root" class="ui-page-sheet" :data-over="over !== undefined || undefined" :data-placing="placing || undefined" @pointermove="move" @pointerleave="leave" @click="click">
    <slot />
    <MarkLayer :key="doc ?? ''" :marks="placed" :pins="pins" :hits="hits" :lit="lit" :searched="searched" @light="(id) => emit('light', id)" @press="(id) => emit('press', id)" />
    <button v-if="placing && aim" ref="target" type="button" class="ui-page-sheet__target" :data-corner="cornerOf(aim)" :aria-label="t('ui.pageTarget', { page: number })" :style="{ left: `${aim.x * 100}%`, top: `${aim.y * 100}%` }" @keydown="key" @click.stop.prevent="emit('put', aim)">
      <Icon name="plus" size="sm" />
    </button>
  </div>
</template>

<style scoped>
.ui-page-sheet { position: relative; }
.ui-page-sheet[data-over] { cursor: pointer; }
.ui-page-sheet[data-placing] { cursor: crosshair; user-select: none; }
/* It stands on its point as the pin will, and hangs on the pointer, so the press goes through it to the page. A press that has no pointer, of a screen reader or a voice, is its own and means where it stands. */
.ui-page-sheet__target { appearance: none; position: absolute; padding: 0; display: grid; place-items: center; inline-size: 1.75rem; block-size: 1.75rem; translate: 0 -100%; pointer-events: none; border: 2px solid var(--ui-paper); border-radius: 1rem 1rem 1rem 0.125rem; background: var(--ui-accent); color: var(--ui-on-accent); color-scheme: light; box-shadow: var(--ui-shadow-md); }
.ui-page-sheet__target[data-corner="bottom-right"] { translate: -100% -100%; border-radius: 1rem 1rem 0.125rem; }
.ui-page-sheet__target[data-corner="top-left"] { translate: 0 0; border-radius: 0.125rem 1rem 1rem; }
.ui-page-sheet__target[data-corner="top-right"] { translate: -100% 0; border-radius: 1rem 0.125rem 1rem 1rem; }
.ui-page-sheet__target:focus-visible { outline: 2px solid var(--ui-focus); outline-offset: 2px; }
</style>
