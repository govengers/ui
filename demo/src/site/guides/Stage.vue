<script setup lang="ts">
// The starter application, large and alive, in the look the page is about. A second look, or the
// other theme, can lie under the same view: the line between them moves by pointer and arrow keys.
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from '../../../../ui/Button/Button.vue'
import SegmentedControl from '../../../../ui/SegmentedControl/SegmentedControl.vue'
import Select from '../../../../ui/Select/Select.vue'
import Tabs from '../../../../ui/Tabs/Tabs.vue'
import { dressed } from '../../samples/address'
import type { Told } from '../../samples/bridge'
import { choose, density, looks, theme } from '../appearance'
import { phone } from '../screen'
import { darkNow } from './dark'
import LiveView from './LiveView.vue'
import { groundOf } from './presets'
import { views } from './views'
import { titleOf as nameOf } from '../appearance'

const props = defineProps<{ look: string; tokens: string }>()
const route = useRoute()
const router = useRouter()

// Where the application is: a tab leads there, and so does whatever is pressed inside it. A view without a tab
// stands in the address as it is: `view=/orders/so-10641`.
const pathOf = (asked: unknown): string => views.find(({ value }) => value === asked)?.path ?? (typeof asked === 'string' && /^\/(?!\/)/.test(asked) ? asked : '/')
const path = ref<string>(pathOf(route.query['view']))
const view = computed({
  get: () => views.find((each) => each.path === path.value)?.value ?? '',
  set: (value: string) => { path.value = pathOf(value) },
})
/** Its settings change how it looks as well: the page around it says what is on the screen, so it goes along. */
function follow(told: Told): void {
  path.value = told.path
  if (told.theme !== theme.value) choose({ theme: told.theme })
  if (told.density !== density.value) choose({ density: told.density })
  if (told.look !== props.look) choose({ look: told.look })
}

const widths = [{ value: 'desktop', label: 'Desktop' }, { value: 'phone', label: 'Phone' }] as const
const usual = phone.value ? 'phone' : 'desktop'
const widthOf = (asked: unknown): 'desktop' | 'phone' => (asked === 'phone' || asked === 'desktop' ? asked : usual)
const width = ref(widthOf(route.query['width']))
const themes = [{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }] as const
const shade = computed({ get: () => (darkNow.value ? 'dark' : 'light'), set: (value) => choose({ theme: value }) })

const otherOf = (asked: unknown): string => (asked === 'theme' || looks.some(({ preset }) => preset === asked && preset !== props.look) ? String(asked) : '')
const other = ref(otherOf(route.query['with']))
const others = computed(() => [
  { value: '', label: 'Nothing' },
  { value: 'theme', label: `${nameOf(props.look)}, ${darkNow.value ? 'light' : 'dark'}` },
  ...looks.filter(({ preset }) => preset !== props.look).map(({ preset }) => ({ value: preset, label: nameOf(preset) })),
])
watch(() => props.look, (look) => { if (other.value === look) other.value = '' })
// What somebody compares, on which page and how wide: a link shows a colleague the same.
const said = computed(() => ({ view: view.value === 'home' ? undefined : view.value || path.value, width: width.value === usual ? undefined : width.value, with: other.value || undefined }))
let writing = 0
watch(said, async () => {
  writing += 1
  await router.replace({ query: { ...route.query, ...said.value } })
  writing -= 1
})
// Back, or a link to another look: what its address says is on the stage.
watch(() => [route.query['view'], route.query['width'], route.query['with']], ([view, wide, beside]) => {
  if (writing > 0) return
  if (view !== said.value.view) path.value = pathOf(view)
  if (wide !== said.value.width) width.value = widthOf(wide)
  if (beside !== said.value.with) other.value = otherOf(beside)
})
const beside = computed(() => (other.value === 'theme' ? { look: props.look, theme: darkNow.value ? 'light' as const : 'dark' as const } : other.value === '' ? undefined : { look: other.value, theme: theme.value }))

const cut = ref(50)
const box = ref<HTMLElement>()
function drag(event: PointerEvent): void {
  if (!(event.currentTarget as HTMLElement).hasPointerCapture(event.pointerId) || !box.value) return
  const { left, width: whole } = box.value.getBoundingClientRect()
  cut.value = Math.min(97, Math.max(3, ((event.clientX - left) / whole) * 100))
}
function press(event: KeyboardEvent): void {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  const step = { ArrowLeft: -5, ArrowRight: 5, Home: -100, End: 100 }[event.key]
  if (step === undefined) return
  event.preventDefault()
  cut.value = Math.min(97, Math.max(3, cut.value + step))
}
/** What travels with an address: the look, the theme and the density, not the tokens. */
const alone = computed(() => dressed(`${import.meta.env.BASE_URL}app/starter${path.value}`, { look: props.look, theme: theme.value, density: density.value }))
</script>

<template>
  <section class="stage" aria-label="The look in use">
    <div class="tools">
      <Tabs v-model="view" :items="views.map(({ value, label }) => ({ value, label }))" label="View" />
      <div class="set">
        <SegmentedControl v-model="width" label="Width" :options="widths" />
        <SegmentedControl v-model="shade" label="Theme" :options="themes" />
      </div>
    </div>
    <div class="frame" :data-width="width">
      <div ref="box" class="box">
        <!-- Half of each lies behind the other: compared they are pictures, or the keys would go where nobody sees them. -->
        <div class="both" :inert="beside !== undefined">
        <LiveView class="view" :look="look" :path="path" :theme="theme" :density="density" :tokens="tokens" :width="width === 'phone' ? 390 : 1100" grow :ground="groundOf(look)" :title="`An application in the look ${nameOf(look)}`" @told="follow" />
        <LiveView
          v-if="beside" :key="other" class="view second" :style="{ clipPath: `inset(0 0 0 ${cut}%)` }" :look="beside.look" :path="path" :theme="beside.theme" :density="density" :tokens="other === 'theme' ? tokens : ''"
          :width="width === 'phone' ? 390 : 1100" grow :ground="groundOf(beside.look)" title="The same view for comparison"
        />
        </div>
        <div
          v-if="beside" class="cut" role="separator" tabindex="0" aria-orientation="vertical" aria-label="Line between the two" :aria-valuenow="Math.round(cut)" aria-valuemin="0" aria-valuemax="100" :style="{ left: `${cut}%` }"
          @pointerdown="($event.currentTarget as HTMLElement).setPointerCapture($event.pointerId)" @pointermove="drag" @keydown="press"
        ><span /></div>
      </div>
    </div>
    <div class="foot">
      <label>Compare with <Select v-model="other" size="sm" :options="others" /></label>
      <p v-if="beside">Both follow the views above.</p>
      <Button size="sm" variant="ghost" :href="alone">{{ tokens ? `Open ${nameOf(look)} without your changes` : 'Open it in the whole window' }}</Button>
    </div>
  </section>
</template>

<style scoped>
.stage { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-3); }
.tools, .foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--ui-space-2) var(--ui-space-4); }
.tools > :first-child { min-width: 0; }
.set { display: flex; gap: var(--ui-space-3); }
/* Side by side they never lack room: as wide as their words, or the box around them would count too little. */
.tools > .set > .ui-segmented { width: max-content; min-width: max-content; }
.frame { height: clamp(26rem, calc(100dvh - 20rem), 50rem); }
.box { position: relative; height: 100%; margin-inline: auto; border: var(--ui-border-width) solid var(--ui-border-strong); border-radius: min(var(--ui-radius-card), 0.75rem); overflow: hidden; }
.frame[data-width="phone"] .box { max-width: 24.375rem; }
.both, .view { position: absolute; inset: 0; }
.cut { position: absolute; inset-block: 0; width: 1.5rem; margin-inline-start: -0.75rem; cursor: ew-resize; touch-action: none; }
.cut::before { content: ""; position: absolute; inset-block: 0; left: calc(0.75rem - 1px); width: 2px; background: var(--ui-ink); }
.cut span { position: absolute; inset-block-start: 50%; left: 0; width: 1.5rem; height: 2.5rem; margin-block-start: -1.25rem; border: 2px solid var(--ui-surface); border-radius: var(--ui-radius-pill); background: var(--ui-ink); }
.cut:focus-visible { outline: none; }
.cut:focus-visible span { outline: 2px solid var(--ui-focus); outline-offset: 2px; }
.foot > :last-child { margin-inline-start: calc(-1 * var(--ui-space-2)); }
.foot p { margin-inline-end: auto; color: var(--ui-muted); font-size: var(--ui-text-sm); }
.foot label { display: inline-flex; align-items: center; gap: var(--ui-space-2); color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
</style>
