<script setup lang="ts">
// A strip of the page with one line on it, larger than on the page beside it: what stands there can be
// read without looking for it. Only a picture; the field beside it says the same in words.
import { computed, nextTick, onMounted, onScopeDispose, ref, useTemplateRef, watch } from 'vue'
import { sheetsOf, textOf } from '../papers'
import Sheet from '../sheets/Sheet.vue'

const props = defineProps<{ paper: string; block: string }>()
const sheet = computed(() => sheetsOf(props.paper)[(textOf(props.paper).find(({ id }) => id === props.block)?.page ?? 1) - 1]!)
const strip = useTemplateRef<HTMLElement>('strip')
/** Its words, not the row of the form they stand in, which goes over the whole page. */
function wordsOf(line: Element): DOMRect {
  const words = document.createRange()
  words.selectNodeContents(line)
  return words.getBoundingClientRect()
}
/** As large as it can be with all of its words in the strip, and never larger than paper held close. */
const largest = 1100
const place = ref({ width: largest, x: 0, y: 0 })

/** Brings the line into the middle; the page is moved, not scrolled, so nothing in it can be reached. */
async function aim(): Promise<void> {
  await nextTick()
  const [box, page] = [strip.value, strip.value?.firstElementChild]
  const line = page?.querySelector(`[data-mark="${CSS.escape(props.block)}"]`)
  if (!box || !page || !line) return
  const [frame, whole] = [box.getBoundingClientRect(), page.getBoundingClientRect()]
  if (whole.width === 0) return
  const inner = wordsOf(line)
  const width = Math.min(largest, (frame.width - 16) / (inner.width / whole.width))
  const scale = width / whole.width
  place.value = { width, x: Math.min(0, Math.max(frame.width - width, 8 - (inner.left - whole.left) * scale)), y: frame.height / 2 - (inner.top - whole.top + inner.height / 2) * scale }
}
// Inside a panel that is still closed it has no size: it aims again when it gets one.
const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(() => void aim())
/** The typeface of the page comes later, and every line stands elsewhere in it. */
const settled = (): void => void aim()
onMounted(() => {
  settled()
  if (strip.value) observer?.observe(strip.value)
  document.fonts?.addEventListener('loadingdone', settled)
})
onScopeDispose(() => {
  observer?.disconnect()
  document.fonts?.removeEventListener('loadingdone', settled)
})
watch(() => [props.paper, props.block], aim)
</script>

<template>
  <div ref="strip" class="strip" aria-hidden="true" inert><div class="whole" :style="{ inlineSize: `${place.width}px`, transform: `translate(${place.x}px, ${place.y}px)` }"><Sheet :sheet="sheet" :marked="[block]" /></div></div>
</template>

<style scoped>
.strip { position: relative; block-size: 3.5rem; margin-block-start: var(--ui-space-2); overflow: hidden; border-radius: var(--ui-radius-control); background: var(--ui-paper); box-shadow: 0 0 0 1px var(--ui-paper-line); }
.whole { position: absolute; inset-block-start: 0; inset-inline-start: 0; }
</style>
