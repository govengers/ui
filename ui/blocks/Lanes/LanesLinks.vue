<script setup lang="ts">
// LanesLinks: the lines from the end of one bar to the start of the one that waits for it. Only those of
// the bar at the pointer, and every one that is contradicted, unless the page asks for all.
import { computed, inject, ref, useId } from 'vue'
import { lanesKey } from './context'
import { stand } from './drawn'
import type { Line, Shown } from './lanes'
import { linkPath, tiePath, type Box } from './links'
import type { Draft } from './moving'
import type { Tie } from './ties'

const props = defineProps<{ lines: readonly Line[]; items: ReadonlyMap<string, Shown>; draft?: Draft | undefined; /** A new one on its way. */ tie?: Tie | undefined; all: boolean }>()
const lanes = inject(lanesKey)!
const { axis, measure, glides } = lanes
const uid = useId()
const svg = ref<SVGSVGElement | null>(null)

/** The top of each row and the line a bar stands on in it. */
const places = computed(() => {
  const { track, pad, sums } = measure.size.value
  const found = new Map<string, { top: number }>()
  let top = 0
  for (const line of props.lines) {
    // In the hand over another row it is tied there, not to the place it left.
    for (const item of line.items) if (item.id !== props.draft?.id || item.row === props.draft.row || !props.lines.some((other) => other.row.id === props.draft!.row)) found.set(item.id, { top: top + pad + track * (line.trackOf.get(item.id) ?? 0) + 2 })
    top += 2 * pad + track * line.tracks + (line.row.capacity === undefined ? 0 : sums)
  }
  return { found, height: top }
})
function boxOf(id: string): Box | undefined {
  const item = props.items.get(id)
  const place = places.value.found.get(id)
  if (!item || !place) return undefined
  const { at, size } = stand(item, axis.value)
  const px = measure.px.value
  const away = glides.away.value.get(id) ?? 0
  const half = item.mark ? 9 : 0
  const inner = item.mark ? (measure.size.value.track - 4) / 2 - half : 0
  return { left: at * px + away - half, right: (at + size) * px + away + half, top: place.top + inner, bottom: place.top + measure.size.value.track - 4 - inner, tip: item.mark }
}
/** Whether another bar of the same line, or the name behind it, stands between the two. */
function crowded(id: string, after: string, from: Box, to: Box): boolean {
  const line = props.lines.find((each) => each.trackOf.has(id))
  return line !== undefined && line.items.some((other) => {
    const box = line.trackOf.get(other.id) === line.trackOf.get(id) ? boxOf(other.id) : undefined
    if (!box || other.id === id || box.left >= to.left) return false
    const name = other.item.label === line.row.label ? 0 : measure.textWidth(other.item.text ?? other.item.label) + 16
    const outside = name > box.right - box.left ? name : 0
    // A name without room before the other bar is not written there.
    return other.id === after ? outside > 0 && outside < to.left - from.right : box.right + outside > from.right - 8
  })
}
const links = computed(() => {
  // A closed row says how it hangs together with the others, not with itself.
  const closed = new Map(props.lines.filter((line) => line.open === false).flatMap((line) => line.items.map((item) => [item.id, line.row.id] as const)))
  const near = props.draft?.id ?? lanes.near.value
  const broken = new Set([...(props.draft?.against ?? lanes.conflicts.value).values()].flat().map((each) => `${each.id} ${each.after}`))
  const moving = new Set(props.draft?.pushed.map(({ id }) => id))
  return [...props.items.values()].flatMap((item) => item.after.flatMap((id) => {
    const conflict = broken.has(`${item.id} ${id}`) && (props.items.get(id)?.end ?? 0) > item.start
    const close = near !== undefined && (near === item.id || near === id || (moving.has(item.id) && (moving.has(id) || id === near)))
    if ((!props.all && !conflict && !close) || (closed.has(id) && closed.get(id) === closed.get(item.id))) return []
    const from = boxOf(id)
    const to = boxOf(item.id)
    return from && to ? [{ key: `${id} ${item.id}`, path: linkPath(from, to, crowded(item.id, id, from, to)), conflict, near: close }] : []
  }))
})
/** To the bar under the pointer, else to the pointer. */
const tied = computed(() => {
  const from = props.tie && boxOf(props.tie.after)
  if (!props.tie || !from) return undefined
  const to = props.tie.id === undefined ? undefined : boxOf(props.tie.id)
  if (to) return linkPath(from, to, crowded(props.tie.id!, props.tie.after, from, to))
  const plane = svg.value?.getBoundingClientRect()
  if (!plane) return undefined
  const x = props.tie.x - plane.left
  return tiePath(from, getComputedStyle(svg.value!).direction === 'rtl' ? plane.width - x : x, props.tie.y - plane.top)
})
const width = computed(() => axis.value.units * measure.px.value)
</script>

<template>
  <svg v-if="links.length > 0 || tie" ref="svg" class="ui-lanes__links" :width="width" :height="places.height" :viewBox="`0 0 ${width} ${places.height}`" aria-hidden="true">
    <defs>
      <marker v-for="kind in ['rest', 'near', 'conflict', 'new']" :id="`${uid}-${kind}`" :key="kind" :data-kind="kind" viewBox="0 0 6 8" refX="6" refY="4" markerWidth="6" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0L6 4L0 8Z" /></marker>
    </defs>
    <path v-for="link in links" :key="link.key" :d="link.path" :data-kind="link.conflict ? 'conflict' : link.near ? 'near' : 'rest'" :marker-end="`url(#${uid}-${link.conflict ? 'conflict' : link.near ? 'near' : 'rest'})`" />
    <path v-if="tied" :d="tied" :data-kind="tie!.refused === undefined ? 'new' : 'conflict'" :marker-end="`url(#${uid}-${tie!.refused === undefined ? 'new' : 'conflict'})`" />
  </svg>
</template>

<style scoped>
.ui-lanes__links { position: absolute; inset-block-start: 0; inset-inline-start: 0; max-width: none; pointer-events: none; }
[dir="rtl"] .ui-lanes__links { scale: -1 1; }
.ui-lanes__links > path { fill: none; stroke: var(--_c); stroke-width: 1.5; stroke-linejoin: round; }
.ui-lanes__links marker path { fill: var(--_c); }
.ui-lanes__links [data-kind="rest"] { --_c: var(--ui-border-strong); }
.ui-lanes__links [data-kind="near"] { --_c: var(--ui-ink-2); }
.ui-lanes__links [data-kind="new"] { --_c: var(--ui-accent); }
.ui-lanes__links [data-kind="conflict"] { --_c: var(--ui-danger); }
.ui-lanes__links > path[data-kind="conflict"] { stroke-dasharray: 4 3; }
</style>
