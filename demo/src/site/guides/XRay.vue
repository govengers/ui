<script setup lang="ts">
// Point at anything in the running application and read which tokens it wears. The picture is one button:
// without a pointer its arrow keys, and the two arrows beside it, go through all of its parts; the words
// lead to the ones most asked for.
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import Button from '../../../../ui/Button/Button.vue'
import Icon from '../../../../ui/Icon/Icon.vue'
import { hex } from './values'
import { density, look, theme } from '../appearance'
import { phone } from '../screen'
import { reader, sources, type Worn } from './inspect'
import LiveView from './LiveView.vue'
import { groundOf } from './presets'
import TokenName from './TokenName.vue'

const spots = [
  { label: 'Page title', at: 'main h1' },
  { label: 'Where you are', at: 'nav [aria-current="page"]' },
  { label: 'Main button', at: '[data-action="createCustomer"]' },
  { label: 'Search field', at: 'main input[type="search"]' },
  { label: 'Head of a column', at: 'main thead th:nth-child(2)' },
  { label: 'A row', at: 'main tbody tr:nth-child(3), main .ui-table [data-row]:nth-child(3)' },
  { label: 'A card', at: '.directory__cards article, .directory__cards .ui-entry' },
  { label: 'A name', at: '.directory__cards h3, .directory__cards a' },
]
const live = useTemplateRef('live')
const read = shallowRef<(element: Element) => Worn[]>()
/** The token another one is declared as, in the application itself. */
const source = shallowRef<(token: string) => string | undefined>(() => undefined)
const worn = shallowRef<Worn[]>([])
const box = ref<{ left: string; top: string; width: string; height: string }>()
/** What stays when the pointer leaves: the part, and its word when one of the buttons led to it. */
const kept = shallowRef<{ element: Element; label?: string | undefined }>()
const name = ref('')
/** Somebody chose a part: a page that goes on loading does not take it away. */
let pressed = false

/** To be seen in the frame, not cut off below it and not only there for a screen reader. */
function seen(element: Element): boolean {
  const { width, height, top, left } = element.getBoundingClientRect()
  const view = element.ownerDocument.defaultView!
  return width > 4 && height > 4 && top >= 0 && left >= 0 && top < view.innerHeight - 8 && left < view.innerWidth - 8 && element.checkVisibility({ visibilityProperty: true, opacityProperty: true })
}
const find = (at: string): Element | undefined => [...live.value?.inside()?.querySelectorAll(at) ?? []].find(seen)
/** The buttons of what this look shows: a directory has cards and no columns, a phone has no head of a column. */
const there = shallowRef<(typeof spots)[number][]>([])

/** Everything somebody could point at, in the order of the page: what has words or a picture, and what paints a ground or a line. */
function every(): Element[] {
  const document = live.value?.inside()
  if (!document) return []
  const paints = (element: Element): boolean => {
    const { backgroundColor, borderBottomWidth } = document.defaultView!.getComputedStyle(element)
    return backgroundColor !== 'rgba(0, 0, 0, 0)' || parseFloat(borderBottomWidth) > 0
  }
  return [...document.querySelectorAll('body *:not(svg, svg *, script, style, option)')].filter((element) => seen(element) && (element.matches('h1, h2, h3, a, button, input, select, label, th, td, p, dt, dd, img, .ui-badge') || paints(element)))
}
const at = ref<{ now: number; of: number }>()
function press(event: KeyboardEvent): void {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  const by = ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as const)[event.key as 'ArrowRight']
  if (!by) return
  event.preventDefault()
  step(by)
}
function step(by: 1 | -1): void {
  const all = every()
  if (all.length === 0) return
  pressed = true
  const from = all.indexOf(kept.value?.element as Element)
  const next = from < 0 ? (by === 1 ? 0 : all.length - 1) : (from + by + all.length) % all.length
  kept.value = { element: all[next]! }
  at.value = { now: next + 1, of: all.length }
  show(all[next]!)
}

function show(element: Element, label = ''): void {
  if (!read.value || !live.value) return
  const { left, top, width, height } = element.getBoundingClientRect()
  const by = live.value.scale
  box.value = { left: `${left * by}px`, top: `${top * by}px`, width: `${width * by}px`, height: `${height * by}px` }
  worn.value = read.value(element)
  const said = [element.textContent, element.getAttribute('aria-label'), element.getAttribute('placeholder'), element.getAttribute('alt')].map((text) => (text ?? '').trim().replace(/\s+/g, ' ')).find(Boolean)
  name.value = label || (said ?? 'A part without words').slice(0, 40)
}
function under(event: PointerEvent): Element | undefined {
  const { left, top } = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const by = live.value?.scale ?? 1
  const found = live.value?.inside()?.elementFromPoint((event.clientX - left) / by, (event.clientY - top) / by)
  return found?.closest('svg')?.parentElement ?? found ?? undefined
}
function move(event: PointerEvent): void {
  const element = event.pointerType === 'mouse' ? under(event) : undefined
  if (element) show(element)
}
function keep(event: PointerEvent): void {
  // Enter and Space press it as well, and point at nothing.
  if (event.detail === 0) return step(1)
  const element = under(event)
  if (!element) return
  pressed = true
  kept.value = { element }
  at.value = undefined
  show(element)
}
function back(): void { if (kept.value?.element.isConnected) show(kept.value.element, kept.value.label) }
function go(spot: (typeof spots)[number]): void {
  const element = find(spot.at)
  if (!element) return
  kept.value = { element, label: spot.label }
  at.value = undefined
  show(element, spot.label)
}
/** The application stands, wears something else now or has another size: read its rules again. */
let soon: ReturnType<typeof setTimeout>[] = []
function again(): void {
  soon.forEach(clearTimeout)
  // Once more when rows and letters have come: what is above the marked part may have grown.
  soon = [340, 1300].map((wait) => setTimeout(() => {
    const document = live.value?.inside()
    if (!document) return
    read.value = reader(document)
    source.value = sources(document)
    there.value = spots.filter((spot) => find(spot.at) !== undefined)
    if (pressed && kept.value?.element.isConnected && seen(kept.value.element)) back()
    else go((pressed ? there.value.find(({ label }) => label === kept.value?.label) : undefined) ?? there.value.find(({ label }) => label === 'Main button') ?? there.value[0] ?? spots[2]!)
  }, wait))
}
const words = useTemplateRef('words')
// Where the words are one row, the one that is on comes into it; the page stays where it is.
watch(kept, () => {
  const on = words.value?.querySelector<HTMLElement>('[aria-pressed="true"]')
  if (on) words.value!.scrollTo({ left: on.offsetLeft - words.value!.offsetLeft - 24 })
}, { flush: 'post' })
const screen = useTemplateRef('screen')
const size = new ResizeObserver(() => { back(); again() })
onMounted(() => size.observe(screen.value!))
onBeforeUnmount(() => { size.disconnect(); soon.forEach(clearTimeout) })
const shown = computed(() => worn.value.map(({ part, token, value }) => ({ part, token, from: source.value(token), text: part === 'Letters' ? value.split(',')[0]!.replaceAll('"', '') : hex(value).replace(/^([\d.]+)px$/, '$1 px').replace(/^#.*0px 0px.*$/, ''), colour: ['Ground', 'Ink', 'Line'].includes(part) ? value : undefined })))
</script>

<template>
  <div class="xray">
    <div ref="screen" class="screen" @pointerleave="back">
      <LiveView ref="live" class="live" :look="look" path="/customers" :theme="theme" :density="density" :width="phone ? 390 : 1100" :ground="groundOf(look)" @told="again" />
      <button type="button" class="glass" aria-label="Parts of the application, arrow keys go from one to the next" @pointermove="move" @click="keep($event as PointerEvent)" @keydown="press"><span v-if="box" class="mark" :style="box" /></button>
    </div>
    <div class="reading">
      <div ref="words" class="spots ui-fade-x" role="group" aria-label="Part of the application">
        <Button v-for="spot in there" :key="spot.label" size="sm" :aria-pressed="kept?.label === spot.label" @click="pressed = true; go(spot)">{{ spot.label }}</Button>
      </div>
      <div class="walk">
        <Button size="sm" label="Part before" :disabled="there.length === 0" @click="step(-1)"><template #icon><Icon name="chevron-left" /></template></Button>
        <Button size="sm" label="Next part" :disabled="there.length === 0" @click="step(1)"><template #icon><Icon name="chevron-right" /></template></Button>
        <span>{{ at ? `Part ${at.now} of ${at.of}` : 'Every part, one after the other' }}</span>
      </div>
      <div aria-live="polite">
        <h3 v-if="name">{{ name }}</h3>
        <dl>
          <div v-for="each in shown" :key="each.part"><dt>{{ each.part }}</dt><dd><TokenName :name="each.token" /><span class="value"><i v-if="each.colour" :style="{ background: each.colour }" />{{ each.text }}<template v-if="each.from">, from <code>{{ each.from }}</code></template></span></dd></div>
        </dl>
      </div>
    </div>
  </div>
</template>

<style scoped>
.xray { display: grid; grid-template-columns: minmax(0, 1fr) 19rem; gap: var(--ui-space-6); align-items: start; }
.screen { position: relative; aspect-ratio: 16 / 9; border: var(--ui-border-width) solid var(--ui-border-strong); border-radius: min(var(--ui-radius-card), 0.75rem); overflow: hidden; }
.live { position: absolute; inset: 0; }
.glass { position: absolute; inset: 0; width: 100%; padding: 0; border: 0; background: none; cursor: crosshair; }
.glass:focus-visible { outline: 2px solid var(--ui-focus); outline-offset: -2px; }
.mark { position: absolute; outline: 2px solid var(--ui-focus); outline-offset: 1px; pointer-events: none; transition: left var(--ui-duration-fast) var(--ui-ease), top var(--ui-duration-fast) var(--ui-ease), width var(--ui-duration-fast) var(--ui-ease), height var(--ui-duration-fast) var(--ui-ease); }
.reading { display: grid; gap: var(--ui-space-4); min-height: 22rem; align-content: start; }
.spots { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); }
.spots [aria-pressed="true"] { background: var(--ui-selected); color: var(--ui-on-selected); }
.walk { display: flex; align-items: center; gap: var(--ui-space-2); color: var(--ui-muted); font-size: var(--ui-text-sm); }
h3 { overflow: hidden; font-size: var(--ui-text-lg); text-overflow: ellipsis; white-space: nowrap; }
dl { display: grid; margin: var(--ui-space-2) 0 0; }
dl > div { display: grid; grid-template-columns: 4rem minmax(0, 1fr); gap: var(--ui-space-2); padding-block: var(--ui-space-2); border-block-start: var(--ui-border-width) solid var(--ui-divider); font-size: var(--ui-text-sm); }
dt { color: var(--ui-muted); line-height: 1.5rem; }
dd { display: grid; margin: 0; }
.value { color: var(--ui-muted); overflow-wrap: anywhere; }
.value code { color: var(--ui-ink-2); }
i { display: inline-block; margin-inline-end: var(--ui-space-1); vertical-align: -0.1em; width: 0.875rem; height: 0.875rem; border: var(--ui-border-width) solid var(--ui-border-strong); border-radius: var(--ui-radius-sm); }
@media (max-width: 64rem) { .xray { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 48rem) {
  /* The part and what it wears on one screen: the picture leaves room for the answer. */
  .xray { gap: var(--ui-space-3); }
  .screen { aspect-ratio: auto; height: min(34rem, 54svh); }
  .reading { grid-template-columns: minmax(0, 1fr) auto; gap: var(--ui-space-3); }
  .reading > :last-child { grid-column: 1 / -1; }
  .walk > span { display: none; }
  .spots { flex-wrap: nowrap; margin-block: -2px; padding-block: 2px; overflow-x: auto; }
  .spots > * { flex: none; }
}
</style>
