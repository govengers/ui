<script setup lang="ts">
// A sample application with the site's bar over it. The application runs in a frame, so its phone
// and tablet layouts answer to the width chosen here; look, theme and state change while it runs,
// and the address always names what is on the screen.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef } from 'vue'
import Button from '../../../ui/Button/Button.vue'
import EmptyState from '../../../ui/EmptyState/EmptyState.vue'
import Icon from '../../../ui/Icon/Icon.vue'
import Menu from '../../../ui/Menu/Menu.vue'
import Sheet from '../../../ui/Sheet/Sheet.vue'
import { looks } from '../looks'
import { brandLooks, stored, theme as ownTheme } from '../presets'
import { overview, samples } from '.'
import { differing, dressed, settingsOf, widths, type Place, type Width } from './address'
import BarChoice from './BarChoice.vue'
import BarGroup from './BarGroup.vue'
import { hear, say, type Asked, type Told } from './bridge'
import type { Density, SampleEntry, Showing, Theme } from './sample'

const props = defineProps<{ entry: SampleEntry; place: Place }>()
const base = import.meta.env.BASE_URL
const home = `${base}app/${props.entry.id}`

const frame = useTemplateRef<HTMLIFrameElement>('frame')
const { width: asked, ...settings } = props.place.settings
const src = dressed(`${home}${props.place.path}`, { ...settings, bare: '1' })
const width = ref<Width>(widths.find((each) => each === asked) ?? 'full')

// What the application told last; the bar shows only that.
const told = shallowRef<Told>()
const waiting = ref(true)
const failed = ref(false)
let patience: ReturnType<typeof setTimeout> | undefined
function wait(): void {
  waiting.value = true
  failed.value = false
  clearTimeout(patience)
  patience = setTimeout(() => { failed.value = waiting.value }, 15_000)
}
wait()

type Wish = Omit<Asked, 'kind'>
/** What was asked for before the application could hear it: the bar shows it, and it is said as soon as somebody listens. */
const early = shallowRef<Wish>({})
/** Whoever takes the tour goes on in the application: the keys it speaks of are pressed there. */
let toTour = false
function ask(change: Wish, fresh = false): void {
  if (waiting.value) return void (early.value = { ...early.value, ...change })
  if (fresh) wait()
  say(frame.value?.contentWindow, { kind: 'asked', ...change })
}
/** A setting shows at once in the bar; what the application then tells is what counts. */
function set(change: Partial<Pick<Told, 'look' | 'theme' | 'density' | 'show'>>, fresh = false): void {
  if (told.value) told.value = { ...told.value, ...change }
  ask(change, fresh)
}
const startsAnew = (state: Showing | undefined): boolean => state === 'loading' || state === 'empty' || state === 'error'
const shown = computed(() => ({ ...told.value, ...early.value }))
const look = computed({ get: () => shown.value.look ?? props.entry.look, set: (value) => set({ look: value }) })
const theme = computed({ get: (): Theme => shown.value.theme ?? 'auto', set: (value) => set({ theme: value }) })
const density = computed({ get: (): Density => shown.value.density ?? 'comfortable', set: (value) => set({ density: value }) })
const show = computed({ get: (): Showing => shown.value.show ?? 'normal', set: (value) => set({ show: value }, startsAnew(value) || startsAnew(told.value?.show)) })

/** The address names what is on the screen: copied, it brings the next person to the same view. */
function address(): void {
  if (!told.value) return
  const keep = { ...differing(props.entry, told.value, stored('theme')), ...(told.value.show === 'normal' ? {} : { show: told.value.show }), ...(width.value === 'full' ? {} : { width: width.value }), ...(settings.still ? { still: settings.still } : {}) }
  history.replaceState(history.state, '', dressed(`${home}${told.value.path}`, keep))
}
/** A phone has no width to choose, unless the address came with one: then there is a way out of it. */
const sized = ref(width.value !== 'full')
const chosenWidth = computed({ get: () => width.value, set: (value) => { width.value = value; sized.value = true; address() } })
const stop = hear<Told>('told', () => frame.value?.contentWindow, (message) => {
  // The first word of a fresh document: whoever pressed nothing since is in the application, its keys work at once.
  if (waiting.value && (toTour || [document.body, stage.value].includes(document.activeElement as HTMLElement))) void nextTick(() => frame.value?.contentWindow?.focus())
  told.value = message
  waiting.value = failed.value = false
  clearTimeout(patience)
  ownTheme.value = message.theme
  if (message.title) document.title = message.title
  address()
  const wish = early.value
  early.value = {}
  // Asked for before the application stood there, the tour begins in the next document.
  toTour = wish.story === 'start'
  if (Object.keys(wish).length === 0) return
  const { story: _story, startOver: _startOver, path: _path, tokens: _tokens, ...settings } = wish
  told.value = { ...message, ...settings }
  ask(wish, startsAnew(wish.show) || wish.story === 'start' || wish.startOver === true)
})
/** Nothing in the frame can be reached before it stands there. */
function skip(): void {
  if (waiting.value) stage.value?.focus()
  else frame.value?.contentWindow?.focus()
}
function again(): void {
  wait()
  try {
    frame.value?.contentWindow?.location.reload()
  } catch {
    // Where the connection failed stands the browser's own page, of another origin and out of reach: the frame sets out anew.
    const { width: _width, ...now } = settingsOf(location.search)
    if (frame.value) frame.value.src = dressed(`${location.pathname}${location.search}${location.hash}`, { ...now, bare: '1' })
  }
}

// The frame has the width that was asked for; a window with less room shows it smaller, as a whole.
const stage = useTemplateRef<HTMLElement>('stage')
const room = ref({ width: 0, height: 0 })
const observer = new ResizeObserver(([entry]) => { if (entry) room.value = { width: entry.contentRect.width, height: entry.contentRect.height } })
onMounted(() => { if (stage.value) observer.observe(stage.value) })
onBeforeUnmount(() => {
  observer.disconnect()
  stop()
  clearTimeout(patience)
})
const phoneHeight = 844
const box = computed(() => {
  if (width.value === 'full' || room.value.width === 0) return undefined
  const wide = Number(width.value)
  const scale = Math.min(1, room.value.width / wide)
  return { wide, scale, high: wide < 640 ? Math.min(phoneHeight, room.value.height / scale) : room.value.height / scale }
})
const style = computed(() => (box.value ? { width: `${box.value.wide}px`, height: `${box.value.high}px`, scale: String(box.value.scale) } : undefined))
const outline = computed(() => (box.value ? { width: `${box.value.wide * box.value.scale}px`, height: `${box.value.high * box.value.scale}px` } : undefined))

const title = (name: string): string => name.charAt(0).toUpperCase() + name.slice(1)
const lookOptions = [...brandLooks, ...looks].map(({ preset }) => ({ value: preset, label: title(preset) }))
const themeOptions: { value: Theme; label: string }[] = [{ value: 'auto', label: 'As the system' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]
const densityOptions: { value: Density; label: string }[] = [{ value: 'comfortable', label: 'Comfortable' }, { value: 'compact', label: 'Compact' }]
const names: Record<(typeof widths)[number], string> = { 1440: 'Desktop, 1440', 1024: 'Tablet, 1024', 390: 'Phone, 390' }
const widthOptions = computed(() => [
  { value: 'full' as Width, label: 'The whole window' },
  ...widths.map((each) => ({ value: each as Width, label: names[each], ...(room.value.width > 0 && room.value.width < Number(each) ? { description: `Shown at ${Math.round((room.value.width / Number(each)) * 100)} %` } : {}) })),
])
const stateOptions: { value: Showing; label: string; description: string }[] = [
  { value: 'normal', label: 'As it is', description: 'Everything answers' },
  { value: 'loading', label: 'Loading', description: 'No read is ever answered' },
  { value: 'empty', label: 'Empty', description: 'A new workspace, nothing in it yet' },
  { value: 'error', label: 'Failed', description: 'Every read is refused' },
  { value: 'slow', label: 'Slow', description: 'Every answer takes 2.5 seconds' },
  { value: 'offline', label: 'Offline', description: 'The connection is lost' },
  { value: 'refuse', label: 'Changes refused', description: 'Reads answer, no change is taken' },
]
const stateName = computed(() => (show.value === 'normal' ? undefined : stateOptions.find((each) => each.value === show.value)?.label))
const others = computed(() => samples.map((sample) => ({ label: sample.name, disabled: sample.id === props.entry.id, run: () => location.assign(`${base}app/${sample.id}/`) })))

const options = ref(false)
const story = computed(() => told.value?.story ?? 'none')
function toggleStory(): void {
  options.value = false
  toTour = story.value !== 'running'
  if (toTour) ask({ story: 'start' }, true)
  else ask({ story: 'stop' })
}
function startOver(): void {
  options.value = false
  ask({ startOver: true }, true)
}
</script>

<template>
  <div class="document">
    <a class="skip" href="#application" @click.prevent="skip">Skip to the application</a>
    <header class="bar">
      <h1 class="ui-visually-hidden">{{ entry.name }}</h1>
      <Button size="sm" variant="ghost" :href="`${base}${overview}`" label="All applications"><template #icon><Icon name="arrow-left" size="sm" /></template></Button>
      <Menu v-if="samples.length > 1" :items="others" label="Applications" align="start">
        <template #trigger="{ toggle, expanded }"><Button class="name" size="sm" variant="ghost" v-bind="expanded" @click="toggle">{{ entry.name }}<Icon name="chevron-down" size="sm" /></Button></template>
      </Menu>
      <strong v-else class="name">{{ entry.name }}</strong>

      <div class="tools">
        <Button v-if="story !== 'none'" size="sm" variant="ghost" @click="toggleStory">{{ story === 'running' ? 'Stop the tour' : 'Take the tour' }}</Button>
        <BarChoice :label="stateName ? 'State' : 'Show a state'" :value="stateName"><BarGroup v-model="show" title="Show every view" name="show" :options="stateOptions" /></BarChoice>
        <BarChoice label="Look" :value="title(look)"><BarGroup v-model="look" title="Look" name="look" :options="lookOptions" /></BarChoice>
        <BarChoice label="Display" :value="width === 'full' ? undefined : width">
          <BarGroup v-model="chosenWidth" title="Width" name="width" :options="widthOptions" />
          <BarGroup v-model="theme" title="Theme" name="theme" :options="themeOptions" />
          <BarGroup v-model="density" title="Density" name="density" :options="densityOptions" />
        </BarChoice>
        <Button size="sm" variant="ghost" @click="startOver">Start over</Button>
      </div>
      <p class="missed" role="status">{{ told?.missed === undefined ? '' : `${title(told.missed)} did not load` }}</p>
      <Button class="options" size="sm" variant="ghost" aria-haspopup="dialog" :aria-expanded="options" @click="options = true"><template #icon><Icon name="sliders-horizontal" size="sm" /></template>Options</Button>
    </header>

    <main ref="stage" class="stage" tabindex="-1" :data-width="width === 'full' ? undefined : width" :aria-busy="waiting || undefined">
      <div class="box" :style="outline">
        <iframe id="application" ref="frame" :src="src" :title="`${entry.name}, the application`" :style="style" :data-waiting="waiting || undefined" :inert="waiting" allow="clipboard-write; fullscreen" />
      </div>
      <div v-if="failed" class="failed">
        <EmptyState kind="failed" title="The application did not start" description="Its files did not arrive. Check the connection, then load it again.">
          <template #action><Button @click="again">Load again</Button></template>
        </EmptyState>
      </div>
    </main>

    <Sheet v-model="options" title="Options">
      <!-- A form of its own: radios of one name belong together per form, and the bar's panels have the same names. -->
      <form class="sheet" @submit.prevent>
        <div class="actions">
          <Button v-if="story !== 'none'" block @click="toggleStory">{{ story === 'running' ? 'Stop the tour' : 'Take the tour' }}</Button>
          <Button block @click="startOver">Start over</Button>
        </div>
        <BarGroup v-if="sized" v-model="chosenWidth" title="Width" name="width" :options="widthOptions" />
        <BarGroup v-model="look" title="Look" name="look" :options="lookOptions" />
        <BarGroup v-model="theme" title="Theme" name="theme" :options="themeOptions" />
        <BarGroup v-model="density" title="Density" name="density" :options="densityOptions" />
        <BarGroup v-model="show" title="Show every view" name="show" :options="stateOptions" />
      </form>
    </Sheet>
  </div>
</template>

<style scoped>
.document { display: grid; grid-template-rows: auto minmax(0, 1fr); height: 100dvh; background: var(--ui-surface-2); color: var(--ui-ink); }
.skip { position: absolute; inset-block-start: 0; z-index: var(--ui-z-sticky); padding: var(--ui-space-2) var(--ui-space-3); background: var(--ui-surface); color: var(--ui-ink); translate: 0 -110%; }
.skip:focus { translate: none; }
.bar {
  display: flex;
  align-items: center;
  gap: var(--ui-space-1);
  min-height: 2.25rem;
  padding-inline: max(var(--ui-space-1), env(safe-area-inset-left)) max(var(--ui-space-1), env(safe-area-inset-right));
  border-block-end: var(--ui-border-width) solid var(--ui-border);
  font-size: var(--ui-text-xs);
}
.bar :deep(:focus-visible) { outline-offset: calc(var(--ui-border-width) * -2); }
.name { overflow: hidden; font-weight: var(--ui-weight-semibold); text-overflow: ellipsis; white-space: nowrap; }
.tools { display: flex; gap: var(--ui-space-1); margin-inline-start: auto; }
.options { display: none; margin-inline-start: auto; }
.missed { color: var(--ui-danger); white-space: nowrap; }
.missed:empty { display: none; }

.stage { position: relative; display: grid; outline: 0; justify-items: center; align-items: start; min-height: 0; overflow: hidden; }
.box { width: 100%; height: 100%; }
iframe { display: block; width: 100%; height: 100%; border: 0; transform-origin: 0 0; transition: opacity var(--ui-duration-fast) var(--ui-ease-out); }
iframe[data-waiting] { opacity: 0; }
/* The edge of the frame where it does not fill the window: outside of it, so it takes nothing of its width. */
.stage[data-width] .box { outline: var(--ui-border-width) solid var(--ui-border-strong); }
.failed { position: absolute; inset: 0; display: grid; place-content: center; }

.sheet { display: grid; gap: var(--ui-space-5); }
.sheet .actions { display: grid; gap: var(--ui-space-2); }
@media (max-width: 48rem) {
  .tools { display: none; }
  .options { display: inline-flex; }
}
</style>
