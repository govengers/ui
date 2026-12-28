<script setup lang="ts">
// Point at anything in the running application and read which tokens it wears. The buttons lead to
// the same answers without a pointer.
import { computed, ref, shallowRef, useTemplateRef } from 'vue'
import Button from '../../../../ui/Button/Button.vue'
import { density, look, theme } from '../appearance'
import { phone } from '../screen'
import { reader, type Worn } from './inspect'
import LiveView from './LiveView.vue'
import { groundOf } from './presets'
import TokenName from './TokenName.vue'
import { hex } from './values'

const spots = [
  { label: 'Page title', at: 'main h1' },
  { label: 'Where you are', at: 'nav [aria-current="page"]' },
  { label: 'Main button', at: '[data-action="createCustomer"]' },
  { label: 'Search field', at: 'main input[type="search"]' },
  { label: 'Head of a column', at: 'main thead th:nth-child(2)' },
  { label: 'A row', at: 'main tbody tr:nth-child(3) td:nth-child(2)' },
]
const live = useTemplateRef('live')
const read = shallowRef<(element: Element) => Worn[]>()
const worn = shallowRef<Worn[]>([])
const box = ref<{ left: string; top: string; width: string; height: string }>()
const kept = ref<Element>()
const name = ref('')

function show(element: Element, label = ''): void {
  if (!read.value || !live.value) return
  const { left, top, width, height } = element.getBoundingClientRect()
  const by = live.value.scale
  box.value = { left: `${left * by}px`, top: `${top * by}px`, width: `${width * by}px`, height: `${height * by}px` }
  worn.value = read.value(element)
  name.value = label || (element.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40)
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
  const element = under(event)
  if (!element) return
  kept.value = element
  show(element)
}
function back(): void { if (kept.value?.isConnected) show(kept.value) }
function go(spot: (typeof spots)[number]): void {
  const element = live.value?.inside()?.querySelector(spot.at)
  if (!element) return
  kept.value = element
  show(element, spot.label)
}
/** The application stands, or wears something else now: read its rules again. */
function again(): void {
  // Once more when rows and letters have come: what is above the marked part may have grown.
  for (const wait of [340, 1300]) setTimeout(() => {
    const document = live.value?.inside()
    if (!document) return
    read.value = reader(document)
    if (kept.value?.isConnected) show(kept.value, name.value)
    else go(spots.find(({ label }) => label === name.value) ?? spots[2]!)
  }, wait)
}
const shown = computed(() => worn.value.map(({ part, token, value }) => ({ part, token, text: part === 'Letters' ? value.split(',')[0]!.replaceAll('"', '') : hex(value).replace(/^([\d.]+)px$/, '$1 px').replace(/^#.*0px 0px.*$/, ''), colour: ['Ground', 'Ink', 'Line'].includes(part) ? value : undefined })))
</script>

<template>
  <div class="xray">
    <div class="screen" @pointerleave="back">
      <LiveView ref="live" class="live" :look="look" path="/customers" :theme="theme" :density="density" :width="phone ? 390 : 1100" :ground="groundOf(look)" @told="again" />
      <div class="glass" @pointermove="move" @click="keep($event as PointerEvent)"><span v-if="box" class="mark" :style="box" /></div>
    </div>
    <div class="reading">
      <div class="spots" role="group" aria-label="Part of the application">
        <Button v-for="spot in spots" :key="spot.label" size="sm" :aria-pressed="name === spot.label" @click="go(spot)">{{ spot.label }}</Button>
      </div>
      <div aria-live="polite">
        <h3 v-if="name">{{ name }}</h3>
        <dl>
          <div v-for="each in shown" :key="each.part"><dt>{{ each.part }}</dt><dd><TokenName :name="each.token" /><span class="value"><i v-if="each.colour" :style="{ background: each.colour }" />{{ each.text }}</span></dd></div>
        </dl>
      </div>
    </div>
  </div>
</template>

<style scoped>
.xray { display: grid; grid-template-columns: minmax(0, 1fr) 19rem; gap: var(--ui-space-6); align-items: start; }
.screen { position: relative; aspect-ratio: 16 / 9; border: var(--ui-border-width) solid var(--ui-border-strong); border-radius: min(var(--ui-radius-card), 0.75rem); overflow: hidden; }
.live { position: absolute; inset: 0; }
.glass { position: absolute; inset: 0; cursor: crosshair; }
.mark { position: absolute; outline: 2px solid var(--ui-focus); outline-offset: 1px; pointer-events: none; transition: left var(--ui-duration-fast) var(--ui-ease), top var(--ui-duration-fast) var(--ui-ease), width var(--ui-duration-fast) var(--ui-ease), height var(--ui-duration-fast) var(--ui-ease); }
.reading { display: grid; gap: var(--ui-space-4); min-height: 22rem; align-content: start; }
.spots { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); }
.spots [aria-pressed="true"] { background: var(--ui-selected); color: var(--ui-on-selected); }
h3 { overflow: hidden; font-size: var(--ui-text-lg); text-overflow: ellipsis; white-space: nowrap; }
dl { display: grid; margin: var(--ui-space-2) 0 0; }
dl > div { display: grid; grid-template-columns: 4rem minmax(0, 1fr); gap: var(--ui-space-2); padding-block: var(--ui-space-2); border-block-start: var(--ui-border-width) solid var(--ui-divider); font-size: var(--ui-text-sm); }
dt { color: var(--ui-muted); line-height: 1.5rem; }
dd { display: grid; margin: 0; }
.value { display: inline-flex; align-items: center; gap: var(--ui-space-1); color: var(--ui-muted); }
i { width: 0.875rem; height: 0.875rem; border: var(--ui-border-width) solid var(--ui-border-strong); border-radius: var(--ui-radius-sm); }
@media (max-width: 64rem) { .xray { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 48rem) { .screen { aspect-ratio: 39 / 60; } }
</style>
