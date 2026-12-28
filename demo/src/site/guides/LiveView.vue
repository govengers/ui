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
  /** The width the application thinks it has; the frame is drawn smaller to fit the box. */
  width?: number
  /** Use the width of the box once it is wider than `width`, at full size. */
  grow?: boolean
  show?: Showing
  /** Nothing happens by itself in it: a picture. */
  still?: boolean
  /** Tokens on top of the look, as a stylesheet. */
  tokens?: string
  /** What it shows, for a screen reader. Without it the frame is a picture beside a text that says it. */
  title?: string | undefined
  /** The ground until the application stands. */
  ground?: string | undefined
}>(), { app: 'starter', still: true, path: '/', theme: 'auto', density: 'comfortable', width: 1120, show: 'normal', tokens: '', title: undefined, ground: undefined })
const emit = defineEmits<{ told: [told: Told] }>()

const base = import.meta.env.BASE_URL
const box = useTemplateRef<HTMLElement>('box')
const frame = useTemplateRef<HTMLIFrameElement>('frame')
const room = ref({ width: 0, height: 0 })
const wide = computed(() => (props.grow ? Math.max(props.width, room.value.width) : props.width))
const scale = computed(() => room.value.width / wide.value)
const style = computed(() => ({ width: `${wide.value}px`, height: `${Math.ceil(room.value.height / (scale.value || 1))}px`, scale: String(scale.value) }))

const src = ref<string>()
const stands = ref(false)
/** It did not answer in eight seconds. It may still come. */
const silent = ref(false)
let done: (() => void) | undefined
let gone = false
let patience: ReturnType<typeof setTimeout> | undefined
async function load(): Promise<void> {
  const free = await turn()
  if (gone) return free()
  done = free
  // An application that does not answer does not hold up the others, and whoever wants to use it hears of it.
  patience = setTimeout(() => { free(); silent.value = true }, 8000)
  src.value = dressed(`${base}app/${props.app}${props.path}`, { look: props.look, theme: props.theme, density: props.density, bare: '1', ...(props.still ? { still: '1' } : {}), ...(props.show === 'normal' ? {} : { show: props.show }) })
}

async function again(): Promise<void> {
  silent.value = false
  src.value = undefined
  await nextTick()
  await load()
}

const ask = (change: Omit<Asked, 'kind'>): void => say(frame.value?.contentWindow, { kind: 'asked', ...change })
let told: Told | undefined
let asked = 0
const stop = hear<Told>('told', () => frame.value?.contentWindow, (message) => {
  const first = told === undefined || !stands.value
  told = message
  emit('told', message)
  // A state is a document of its own: what was asked of the one before while it went away is asked again.
  if (message.show === props.show) asked = 0
  else if ((asked += 1) <= 3) ask({ show: props.show })
  if (!first) return
  silent.value = false
  const inner = frame.value?.contentWindow as (Window & typeof globalThis) | null | undefined
  if (props.title === undefined && inner) inner.HTMLElement.prototype.focus = () => undefined
  giveBack()
  // What was chosen while it loaded, and what the address cannot carry.
  if (message.look !== props.look) ask({ look: props.look })
  if (message.theme !== props.theme) ask({ theme: props.theme })
  if (message.density !== props.density) ask({ density: props.density })
  if (message.path !== props.path) ask({ path: props.path })
  if (props.tokens) ask({ tokens: props.tokens })
  clearTimeout(patience)
  done?.()
  // Its first rows come a moment after its frame does.
  patience = setTimeout(() => { stands.value = true }, 260)
})
watch(() => props.look, (look) => ask({ look }))
watch(() => props.theme, (theme) => ask({ theme }))
watch(() => props.density, (density) => ask({ density }))
watch(() => props.path, (path) => ask({ path }))
watch(() => props.tokens, (tokens) => ask({ tokens }))
watch(() => props.show, (show) => ask({ show }))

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
  done?.()
})
/** The running application, for what reads it: the same origin, drawn at `scale`. */
const inside = (): Document | undefined => (stands.value ? frame.value?.contentDocument ?? undefined : undefined)
defineExpose({ ask, inside, scale })
</script>

<template>
  <div ref="box" class="view" :style="{ background: ground }" :aria-busy="(title !== undefined && !stands) || undefined">
    <iframe
      v-if="src" ref="frame" :src="src" :style="style" :data-stands="stands || undefined"
      :title="title ?? ''" :inert="title === undefined || !stands" :aria-hidden="title === undefined || undefined" :tabindex="title === undefined ? -1 : undefined" :scrolling="title === undefined ? 'no' : undefined"
    />
    <template v-if="!stands">
      <EmptyState v-if="silent && title !== undefined" class="silent" kind="failed" title="The application did not start" description="The connection may be slow."><template #action><Button @click="again">Try again</Button></template></EmptyState>
      <!-- A picture stands beside a text that says what it shows: a reader hears nothing of it. -->
      <p v-else-if="silent" class="silent none" aria-hidden="true">The picture did not load.</p>
      <div v-else-if="title !== undefined" class="waits"><Skeleton width="30%" height="2rem" shape="rect" /><Skeleton shape="row" lead="none" :count="5" :lines="2" /></div>
    </template>
  </div>
</template>

<style scoped>
.view { position: relative; overflow: hidden; background: var(--ui-surface-2); }
iframe { position: absolute; inset-block-start: 0; left: 0; display: block; border: 0; opacity: 0; transform-origin: 0 0; transition: opacity var(--ui-duration) var(--ui-ease-out); }
/* Not 1: Chrome takes an opaque frame as covering its whole box, and after a look with rounder corners it
   leaves the page behind them unpainted. */
iframe[data-stands] { opacity: 0.999; }
iframe[inert] { pointer-events: none; }
.waits, .silent { position: absolute; inset: 0; padding: var(--ui-space-8) var(--ui-space-6); }
.waits { display: grid; align-content: start; gap: var(--ui-space-8); animation: late 1ms var(--ui-loading-delay) backwards; }
@keyframes late { from { visibility: hidden; } }
/* On the ground of a look that is not the one of the page: its own ground under the words. */
.none { display: grid; place-content: center; background: var(--ui-surface-2); color: var(--ui-muted); font-size: var(--ui-text-sm); }
</style>
