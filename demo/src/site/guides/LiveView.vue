<script setup lang="ts">
// One view of a sample application, alive, in a frame as large as the box it stands in. Another
// look, theme, density, view or a set of tokens goes to the running application as a message: the
// frame is loaded once and the browser's history gets no entry of it.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import EmptyState from '../../../../ui/EmptyState/EmptyState.vue'
import Button from '../../../../ui/Button/Button.vue'
import Skeleton from '../../../../ui/Skeleton/Skeleton.vue'
import type { Theme } from '../../../../ui/theme'
import { dressed } from '../../samples/address'
import { hear, say, type Asked, type Told } from '../../samples/bridge'
import type { Density, Showing } from '../../samples/sample'
import { turn } from './queue'

const props = withDefaults(defineProps<{
  /** The sample; the starter application by default. */
  app?: string
  look: string
  /** The view, as an address inside the application: "/customers?status=active". */
  path?: string
  theme?: Theme
  density?: Density
  /** The width the application thinks it has; the frame is drawn smaller to fit the box, never larger: a wider box is its width. */
  width?: number
  show?: Showing
  /** Nothing happens by itself in it: a picture. */
  still?: boolean
  /** Tokens on top of the look, as a stylesheet. */
  tokens?: string
  /** What it shows, for a screen reader. Without it the frame is a picture beside a text that says it. */
  title?: string | undefined
  /** The ground until the application stands. */
  ground?: string | undefined
  /** It comes over another one, which is seen through it until this one stands. */
  over?: boolean
}>(), { app: 'starter', still: true, path: '/', theme: 'auto', density: 'comfortable', width: 1120, show: 'normal', tokens: '', title: undefined, ground: undefined })
const emit = defineEmits<{ told: [told: Told]; /** It has come in, or it says that it did not. */ settled: [] }>()

const base = import.meta.env.BASE_URL
const box = useTemplateRef<HTMLElement>('box')
const frame = useTemplateRef<HTMLIFrameElement>('frame')
const room = ref({ width: 0, height: 0 })
const wide = computed(() => Math.max(props.width, room.value.width))
const scale = computed(() => room.value.width / wide.value)
const style = computed(() => ({ width: `${wide.value}px`, height: `${Math.ceil(room.value.height / (scale.value || 1))}px`, scale: String(scale.value) }))

const src = ref<string>()
const stands = ref(false)
/** It did not answer in eight seconds. It may still come. */
const silent = ref(false)
/** It stands inside a link: a button in it would be one in the other. The link leads to the application itself. */
const within = computed(() => silent.value && Boolean(box.value?.closest('a')))
let done: (() => void) | undefined
let gone = false
let patience: ReturnType<typeof setTimeout> | undefined
async function load(): Promise<void> {
  const free = await turn()
  if (gone) return free()
  done = free
  // An application that does not answer does not hold up the others, and whoever wants to use it hears of it.
  patience = setTimeout(() => { free(); silent.value = true; emit('settled') }, 8000)
  src.value = dressed(`${base}app/${props.app}${props.path}`, { look: props.look, theme: props.theme, density: props.density, bare: '1', ...(props.still ? { still: '1' } : {}), ...(props.show === 'normal' ? {} : { show: props.show }) })
}

async function again(): Promise<void> {
  silent.value = false
  src.value = undefined
  await nextTick()
  await load()
}

/** Asked for and not answered yet. Until then the application still speaks of before, and nobody is to follow it back there. */
let wanted: Partial<Pick<Told, 'look' | 'theme' | 'density' | 'path'>> = {}
let patient: ReturnType<typeof setTimeout> | undefined
function ask(change: Omit<Asked, 'kind'>): void {
  for (const key of ['look', 'theme', 'density', 'path'] as const) if (change[key] !== undefined) Object.assign(wanted, { [key]: change[key] })
  clearTimeout(patient)
  patient = setTimeout(() => { wanted = {} }, 3000)
  say(frame.value?.contentWindow, { kind: 'asked', ...change })
}
let told: Told | undefined
let asked = 0
const stop = hear<Told>('told', () => frame.value?.contentWindow, (message) => {
  const first = told === undefined || !stands.value
  told = message
  // What was chosen while it loaded, and what the address cannot carry.
  if (first) ask({ ...differs(message), ...(props.tokens ? { tokens: props.tokens } : {}) })
  for (const key of ['look', 'theme', 'density', 'path'] as const) if (wanted[key] === message[key]) delete wanted[key]
  emit('told', { ...message, ...wanted })
  // A state is a document of its own: what was asked of the one before while it went away is asked again.
  if (message.show === props.show) asked = 0
  else if ((asked += 1) <= 3) ask({ show: props.show })
  if (!first) return
  silent.value = false
  const inner = frame.value?.contentWindow as (Window & typeof globalThis) | null | undefined
  if (props.title === undefined && inner) inner.HTMLElement.prototype.focus = () => undefined
  giveBack()
  clearTimeout(patience)
  done?.()
  // Its first rows come a moment after its frame does. Over another one it has the time to be complete.
  patience = setTimeout(() => { stands.value = true }, props.over ? 400 : 260)
})
const differs = (message: Told): Partial<Pick<Told, 'look' | 'theme' | 'density' | 'path'>> => Object.fromEntries((['look', 'theme', 'density', 'path'] as const).filter((key) => message[key] !== props[key]).map((key) => [key, props[key]]))
watch(() => props.look, (look) => ask({ look }))
watch(() => props.theme, (theme) => ask({ theme }))
watch(() => props.density, (density) => ask({ density }))
watch(() => props.path, (path) => ask({ path }))
watch(() => props.tokens, (tokens) => ask({ tokens }))
// A state is shown on the view it was asked for, wherever somebody went inside meanwhile.
watch(() => props.show, (show) => ask({ show, path: props.path }))

const measure = new ResizeObserver(([entry]) => { if (entry) room.value = { width: entry.contentRect.width, height: entry.contentRect.height } })
const near = new IntersectionObserver((entries) => {
  if (!entries.some((entry) => entry.isIntersecting)) return
  near.disconnect()
  void load()
}, { rootMargin: '300px' })
// An application takes the focus when its page changes or a form opens. A picture never may, and one
// to be used not while it loads: somebody else has it. The window loses it to the frame then.
let had: Element | null = null
const remember = (event: FocusEvent): void => { had = event.target as Element }
function giveBack(): void {
  if (document.activeElement !== frame.value || !frame.value || (props.title !== undefined && stands.value)) return
  frame.value.blur()
  window.focus()
  if (had instanceof HTMLElement && had.isConnected) had.focus({ preventScroll: true })
}
onMounted(async () => {
  had = document.activeElement
  document.addEventListener('focusin', remember)
  window.addEventListener('blur', giveBack)
  await nextTick()
  if (!box.value) return
  measure.observe(box.value)
  near.observe(box.value)
})
onBeforeUnmount(() => {
  gone = true
  document.removeEventListener('focusin', remember)
  window.removeEventListener('blur', giveBack)
  measure.disconnect()
  near.disconnect()
  stop()
  clearTimeout(patience)
  clearTimeout(patient)
  done?.()
})
/** The running application, for what reads it: the same origin, drawn at `scale`. */
const inside = (): Document | undefined => (stands.value ? frame.value?.contentDocument ?? undefined : undefined)
defineExpose({ ask, inside, scale })
</script>

<template>
  <div ref="box" class="view" :data-picture="title === undefined || undefined" :style="{ background: over ? 'none' : ground }" :aria-busy="(title !== undefined && !stands) || undefined">
    <iframe
      v-if="src" ref="frame" :src="src" :style="style" :data-stands="stands || undefined" :data-over="over || undefined"
      :title="title ?? ''" :inert="title === undefined || !stands" :aria-hidden="title === undefined || undefined" :tabindex="title === undefined ? -1 : undefined" :scrolling="title === undefined ? 'no' : undefined"
      @transitionend="emit('settled')"
    />
    <template v-if="!stands">
      <EmptyState v-if="silent && title !== undefined" class="silent" kind="failed" title="The application did not start" description="The connection may be slow."><template #action><Button @click="again">Try again</Button></template></EmptyState>
      <!-- A picture is small, and may lie under the press of a whole card. -->
      <div v-else-if="silent" class="lost" :role="within ? undefined : 'status'"><p>The picture did not load.</p><Button v-if="!within" size="sm" @click="again">Try again</Button></div>
      <div v-else-if="!over" class="waits"><Skeleton width="30%" height="2rem" shape="rect" /><Skeleton shape="row" lead="none" :count="title === undefined ? 3 : 5" :lines="2" /></div>
    </template>
  </div>
</template>

<style scoped>
.view { position: relative; overflow: hidden; background: var(--ui-surface-2); }
iframe { position: absolute; inset-block-start: 0; left: 0; display: block; border: 0; opacity: 0; transform-origin: 0 0; transition: opacity var(--ui-duration) var(--ui-ease-out); }
/* Not 1: Chrome takes an opaque frame as covering its whole box, and after a look with rounder corners it
   leaves the page behind them unpainted. */
iframe[data-stands] { opacity: 0.999; }
/* Two of them are read through each other as short as can be. */
iframe[data-over] { transition-duration: var(--ui-duration-fast); }
iframe[inert] { pointer-events: none; }
.waits, .silent { position: absolute; inset: 0; padding: var(--ui-space-8) var(--ui-space-6); }
.waits { display: grid; align-content: start; gap: var(--ui-space-8); animation: late 1ms var(--ui-loading-delay) backwards; }
@keyframes late { from { visibility: hidden; } }
.view[data-picture] .waits { gap: var(--ui-space-3); padding: 8%; }
.lost { position: absolute; inset: 0; z-index: 1; display: grid; align-content: center; justify-items: center; gap: var(--ui-space-2); background: var(--ui-surface-2); color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
</style>
