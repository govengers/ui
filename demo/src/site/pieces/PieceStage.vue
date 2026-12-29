<script setup lang="ts">
// The stage: one example in a document of its own, at the width of a desktop part, a tablet or a phone,
// in any look, dark, compact, right to left, slowly. It follows the site until somebody turns
// something here, and only the stage changes then.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import Button from '../../../../ui/Button/Button.vue'
import Icon from '../../../../ui/Icon/Icon.vue'
import Select from '../../../../ui/Select/Select.vue'
import { density, look, looks, motion, theme, titleOf } from '../appearance'
import SegmentedControl from '../../../../ui/SegmentedControl/SegmentedControl.vue'
import { phone } from '../screen'
import LedTo from './LedTo.vue'
import { sayTurned, stageAddress, tallest, untouched, type FromStage, type StageState, type ToStage, type Turned } from './stage-frame'
import type { Entry } from './types'

const props = withDefaults(defineProps<{
  entry: Entry
  example?: number
  /** What the frame is called for a screen reader. */
  title: string
  /** Props set by the controls. */
  set?: Record<string, unknown>
  /** It moves: a button starts it again, another slows it down. */
  moves?: boolean
  /** It brings words along, in English and German. */
  speaks?: boolean
}>(), { example: 0, set: () => ({}), moves: false, speaks: false })

const emit = defineEmits<{ /** Everything as it was, what the controls beside it set as well. */ reset: [] }>()
const own = defineModel<Turned>('turned', { default: untouched })
const turn = (change: Partial<Turned>): void => { own.value = { ...own.value, ...change } }
const width = computed({ get: () => own.value.width, set: value => { turn({ width: value }) } })
const run = ref(0)
const again = useTemplateRef<InstanceType<typeof Button>>('again')
const changed = computed(() => sayTurned(own.value) !== '' || Object.keys(props.set).length > 0)
function reset(): void {
  own.value = untouched()
  run.value += 1
  emit('reset')
  // The button goes with what it takes back: the next one keeps the place of somebody who is here without a mouse.
  void nextTick(() => again.value?.$el.focus())
}

const system = matchMedia('(prefers-color-scheme: dark)')
const systemDark = ref(system.matches)
const follow = (): void => { systemDark.value = system.matches }
const dark = computed(() => own.value.dark ?? (theme.value === 'auto' ? systemDark.value : theme.value === 'dark'))
const compact = computed(() => own.value.compact ?? density.value === 'compact')
const chosen = computed({ get: () => own.value.look ?? look.value, set: value => { turn({ look: value === look.value ? undefined : value ?? undefined }) } })

const state = computed<StageState>(() => ({
  piece: props.entry.path, example: props.example, look: chosen.value, theme: dark.value ? 'dark' : 'light', density: compact.value ? 'compact' : 'comfortable',
  dir: own.value.rtl ? 'rtl' : 'ltr', lang: own.value.german && props.speaks ? 'de' : 'en', motion: own.value.slow ? 'slow' : motion.value, props: { ...props.set }, run: run.value, open: props.entry.behind !== undefined,
}))
const alone = computed(() => stageAddress(import.meta.env.BASE_URL, state.value))
/** The document loads once; what changes afterwards is told to it, also another piece. */
const first = alone.value

const frame = ref<HTMLIFrameElement>()
const ready = ref(false)
const content = ref(0)
const led = ref<string>()
const page = computed(() => props.entry.tier === 'page')
/** Up to 48rem a long list opens as a sheet from the bottom, which takes its height from the screen it is on. */
const sheets = computed(() => props.entry.opens && (width.value !== 'full' || small.value))
/** Room for what opens below its trigger, and the screen of a phone where the width is that of one. */
const least = computed(() => (width.value === '390' || sheets.value ? 520 : props.entry.behind === 'press' ? 480 : props.entry.opens ? 340 : 240))
/** What a panel that was opened needed. It stays when the panel closes, or the page would jump with every press. */
const room = ref(0)
const height = computed(() => (page.value ? 680 : Math.min(tallest, Math.max(least.value, content.value + 48, room.value))))
watch(() => [props.entry.path, props.example, width.value, run.value], () => { room.value = 0 })
/** The frame has grown under a finger: the page scrolls until all of the panel is in sight, and its trigger still is. */
async function show({ from, to }: { from: number; to: number }): Promise<void> {
  await nextTick()
  if (!frame.value || document.activeElement !== frame.value) return
  const { top } = frame.value.getBoundingClientRect()
  const roof = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0
  const down = Math.min(top + to - window.innerHeight, top + from - roof)
  if (down > 0) window.scrollBy({ top: down, behavior: 'instant' })
}

function tell(): void {
  frame.value?.contentWindow?.postMessage({ to: 'stage', state: JSON.parse(JSON.stringify(state.value)) as StageState } satisfies ToStage, location.origin)
}
function hear(event: MessageEvent<FromStage>): void {
  if (event.origin !== location.origin || event.source !== frame.value?.contentWindow || event.data?.from !== 'stage') return
  if (event.data.ready) { ready.value = true; tell() }
  if (event.data.height !== undefined) content.value = event.data.height
  if (event.data.room && event.data.room.to > height.value) { room.value = event.data.room.to; void show(event.data.room) }
  if (event.data.led !== undefined) led.value = event.data.led ?? undefined
}
watch(state, tell, { deep: true })
watch(() => [props.entry.path, props.example], () => { run.value = 0 })

/** A tablet is offered where there is more room than it takes; narrower, the full width is that of a tablet. */
const stage = ref<HTMLElement>()
const roomy = ref(true)
const small = ref(phone.value)
const sizes = new ResizeObserver(([entry]) => {
  if (!entry) return
  roomy.value = entry.contentRect.width >= 800
  small.value = entry.contentRect.width <= 768
  if (!roomy.value && width.value === '768') width.value = 'full'
})
const widths = computed(() => [{ value: 'full', label: 'Full' }, ...(roomy.value ? [{ value: '768', label: '768' }] as const : []), { value: '390', label: '390' }] as const)
onMounted(() => { window.addEventListener('message', hear); system.addEventListener('change', follow); sizes.observe(stage.value!) })
onBeforeUnmount(() => { window.removeEventListener('message', hear); system.removeEventListener('change', follow); sizes.disconnect() })

const options = looks.map(({ preset }) => ({ value: preset, label: titleOf(preset) }))
</script>

<template>
  <div ref="stage" class="stage">
    <div class="bar" role="toolbar" aria-label="How it is shown">
      <SegmentedControl v-model="width" class="widths" size="sm" label="Width" :options="widths" />
      <Select v-model="chosen" class="look" size="sm" name="stage-look" aria-label="Look" :options="options" />
      <div class="toggles ui-fade-x">
        <Button class="toggle" size="sm" variant="ghost" :aria-pressed="dark" @click="turn({ dark: !dark })">Dark</Button>
        <Button class="toggle" size="sm" variant="ghost" :aria-pressed="compact" @click="turn({ compact: !compact })">Compact</Button>
        <Button class="toggle" size="sm" variant="ghost" :aria-pressed="own.rtl" @click="turn({ rtl: !own.rtl })">Right to left</Button>
        <Button v-if="speaks" class="toggle" size="sm" variant="ghost" :aria-pressed="own.german" @click="turn({ german: !own.german })">German</Button>
        <Button v-if="moves" class="toggle" size="sm" variant="ghost" :aria-pressed="own.slow" @click="turn({ slow: !own.slow })">Slowly</Button>
      </div>
      <div class="end">
        <Button v-if="changed" size="sm" variant="ghost" @click="reset">Reset</Button>
        <Button ref="again" size="sm" variant="ghost" :label="moves ? 'Play it again' : 'Start again'" @click="run += 1"><template #icon><Icon name="refresh-cw" /></template></Button>
        <Button size="sm" variant="ghost" label="Open alone in a new tab" :href="alone" target="_blank"><template #icon><Icon name="external-link" /></template></Button>
      </div>
    </div>
    <p v-if="speaks && own.german" class="note">What {{ entry.name }} itself says is in German. The words of the example are those of an application, and stay.</p>
    <div class="floor" :data-narrow="width !== 'full' || undefined">
      <iframe ref="frame" class="frame" :src="first" :title="title" :data-ready="ready || undefined" :style="{ width: width === 'full' ? '100%' : `${width}px`, height: `${height}px` }" />
    </div>
    <LedTo class="led" :to="led" />
  </div>
</template>

<style scoped>
.bar { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2) var(--ui-space-3); padding: var(--ui-space-2) var(--ui-space-2) var(--ui-space-2) var(--ui-space-3); border-block-end: var(--ui-border-width) solid var(--ui-border); }
.look { width: 8.5rem; }
.note { padding: var(--ui-space-2) var(--ui-space-3); border-block-end: var(--ui-border-width) solid var(--ui-border); color: var(--ui-muted); font-size: var(--ui-text-sm); }
/* In sight wherever the link stands: the frame of a page is as high as the window, and an answer under it nobody would see. */
.led:not(:empty) { position: sticky; inset-block-end: 0; z-index: var(--ui-z-sticky); padding: var(--ui-space-2) var(--ui-space-3); border-block-start: var(--ui-border-width) solid var(--ui-border); background: var(--ui-bg); }
.toggles, .end { display: flex; flex-wrap: wrap; gap: var(--ui-space-1); }
.end { margin-inline-start: auto; }
.toggle[aria-pressed="true"] { background: var(--ui-selected); color: var(--ui-on-selected); }
/* The floor shows beside a narrow frame; it keeps the height, so the page does not jump when the next piece comes. */
.floor { display: grid; justify-content: center; grid-template-columns: minmax(0, 100%); justify-items: center; overflow-x: auto; background: var(--ui-bg); }
.floor[data-narrow] { background: var(--ui-sunk); }
.frame { display: block; max-width: 100%; border: 0; background: var(--ui-bg); opacity: 0; }
.frame[data-ready] { opacity: 1; }
/* The two lines beside it are not part of its 390 pixels. */
.floor[data-narrow] .frame { box-sizing: content-box; border-inline: var(--ui-border-width) solid var(--ui-border); }
@media (max-width: 48rem) {
  .widths { display: none; }
  .look { flex: 1 1 8rem; }
  .toggles { order: 1; flex: 1 1 100%; flex-wrap: nowrap; min-width: 0; overflow-x: auto; margin-inline-start: calc(-1 * var(--ui-space-2)); }
  /* A little closer, so that all five are there at 390 pixels. */
  .toggles { gap: 0; }
  .bar .toggles > .toggle { flex: none; padding-inline: var(--ui-space-2); }
}
</style>
