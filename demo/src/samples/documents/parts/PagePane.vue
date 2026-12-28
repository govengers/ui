<script setup lang="ts">
// A document as its pages, the biggest thing on the screen: they scroll under a row of tools, and the
// place something was read from comes into sight when somebody asks for it (place.ts).
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import { formatBytes, formatPercent } from '../../../../../ui/format'
import { ariaKeys, useShortcuts } from '../../../../../ui/shortcuts'
import { sheetsOf } from '../papers'
import Sheet from '../sheets/Sheet.vue'
import type { ShownDocument } from '../world'
import PageText from './PageText.vue'
import { usePlace } from './place'
import { useZoom } from './zoom'

const props = defineProps<{ document: Pick<ShownDocument, 'id' | 'title' | 'type' | 'version' | 'paper' | 'file' | 'size'>; /** Little room: one button goes from the width of the screen to the printed size and back. */ slim?: boolean }>()
const { t, locale } = useI18n()
const { marked, pointed, wanted } = usePlace()

const pane = useTemplateRef<HTMLElement>('pane')
const { width, percent, fitted, larger, smaller, to } = useZoom(pane, () => {
  const { paddingInlineStart, paddingInlineEnd } = getComputedStyle(pane.value!)
  return parseFloat(paddingInlineStart) + parseFloat(paddingInlineEnd)
})
const sheets = computed(() => (props.document.paper === null ? [] : sheetsOf(props.document.paper)))
const picture = computed(() => (props.document.file?.type.startsWith('image/') ? props.document.file.url : undefined))
/** Of a photo nobody could read there is no text either. */
const readable = computed(() => props.document.paper !== null && props.document.type !== null)
const pdf = computed(() => (props.document.file?.type === 'application/pdf' && navigator.pdfViewerEnabled ? props.document.file.url : undefined))
const count = computed(() => Math.max(1, sheets.value.length))
const wantsText = ref(false)
const asText = computed(() => wantsText.value && readable.value)
const key = computed(() => `${props.document.id}/${props.document.version}`)

// ---- where one stands ----
const page = ref(1)
const pages = (): HTMLElement[] => [...pane.value?.querySelectorAll<HTMLElement>('.page') ?? []]
function onScroll(): void {
  const { top, height } = pane.value!.getBoundingClientRect()
  page.value = Math.max(1, pages().filter((each) => each.getBoundingClientRect().top < top + height / 2).length)
}
const smooth = (): ScrollBehavior => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth')
function turn(by: number): void {
  const next = pages()[page.value - 1 + by]
  if (next && pane.value) pane.value.scrollTo({ top: pane.value.scrollTop + next.getBoundingClientRect().top - pane.value.getBoundingClientRect().top - 16, behavior: smooth() })
}
/** The block in the upper third, where the eye begins; nothing moves when it is well in sight already. */
watch(wanted, async (wish) => {
  await nextTick()
  const [box, target] = [pane.value, wish && pane.value?.querySelector(`[data-block="${CSS.escape(wish.block)}"]`)]
  if (!box || !target) return
  const [outer, inner] = [box.getBoundingClientRect(), target.getBoundingClientRect()]
  if (inner.top > outer.top + 24 && inner.bottom < outer.bottom - 24 && inner.left >= outer.left && inner.right <= outer.right) return
  box.scrollTo({ top: box.scrollTop + inner.top - outer.top - outer.height / 3, left: Math.max(0, box.scrollLeft + inner.left - outer.left - 24), behavior: smooth() })
}, { flush: 'post' })
/** Larger and smaller round the middle of what is on the screen. */
async function zoom(scale: number | undefined): Promise<void> {
  const box = pane.value
  const [x, y] = box ? [(box.scrollLeft + box.clientWidth / 2) / box.scrollWidth, (box.scrollTop + box.clientHeight / 2) / box.scrollHeight] : [0, 0]
  to(scale)
  await nextTick()
  box?.scrollTo({ left: x * box.scrollWidth - box.clientWidth / 2, top: y * box.scrollHeight - box.clientHeight / 2 })
}

// The next one on the pile comes up from below; the first one lies there.
const comes = ref(false)
watch(key, async () => {
  comes.value = true
  page.value = 1
  await nextTick()
  pane.value?.scrollTo({ top: 0, left: 0 })
})

const inPages = ref(false)
defineExpose({ /** The arrow keys belong to the page while it has the focus. */ inPages })
useShortcuts(() => t('documents.parts.keys'), () => [
  { keys: ']', label: t('documents.parts.nextPage'), run: () => turn(1), when: page.value < count.value },
  { keys: '[', label: t('documents.parts.previousPage'), run: () => turn(-1), when: page.value > 1 },
  { keys: '+', label: t('documents.parts.larger'), run: () => zoom(larger.value), when: larger.value !== undefined && !asText.value },
  { keys: '-', label: t('documents.parts.smaller'), run: () => zoom(smaller.value), when: smaller.value !== undefined && !asText.value },
  { keys: '0', label: t('documents.parts.fit'), run: () => zoom(undefined), when: !fitted.value },
])
</script>

<template>
  <section class="pane" :aria-label="t('documents.parts.pages', { title: document.title })">
    <div class="tools">
      <div class="lead"><slot name="lead" /></div>
      <div v-if="sheets.length > 1 && !asText" class="group">
        <Button v-if="!slim" variant="ghost" size="sm" :label="t('documents.parts.previousPage')" :disabled="page === 1" @click="turn(-1)"><template #icon><Icon name="chevron-up" /></template></Button>
        <span class="count"><span aria-hidden="true">{{ page }} / {{ count }}</span><span class="ui-visually-hidden">{{ t('documents.parts.pageOf', { n: page, all: count }) }}</span></span>
        <Button v-if="!slim" variant="ghost" size="sm" :label="t('documents.parts.nextPage')" :disabled="page === count" @click="turn(1)"><template #icon><Icon name="chevron-down" /></template></Button>
      </div>
      <Button v-if="slim && !asText && sheets.length > 0" variant="ghost" size="sm" :label="t(fitted ? 'documents.parts.larger' : 'documents.parts.fit')" @click="zoom(fitted ? 1 : undefined)"><template #icon><Icon :name="fitted ? 'zoom-in' : 'zoom-out'" /></template></Button>
      <div v-else-if="sheets.length > 0 && !asText" class="group">
        <Button variant="ghost" size="sm" :label="t('documents.parts.smaller')" :aria-keyshortcuts="ariaKeys('-')" :disabled="smaller === undefined" @click="zoom(smaller)"><template #icon><Icon name="zoom-out" /></template></Button>
        <Button variant="ghost" size="sm" class="percent" :aria-label="t('documents.parts.zoomNow', { percent: formatPercent(percent / 100, locale) })" @click="zoom(undefined)">{{ formatPercent(percent / 100, locale) }}</Button>
        <Button variant="ghost" size="sm" :label="t('documents.parts.larger')" :aria-keyshortcuts="ariaKeys('+')" :disabled="larger === undefined" @click="zoom(larger)"><template #icon><Icon name="zoom-in" /></template></Button>
      </div>
      <Button v-if="readable" variant="ghost" size="sm" :aria-label="t(asText ? 'documents.parts.showPage' : 'documents.parts.showText')" @click="wantsText = !wantsText">{{ t(asText ? 'documents.parts.page' : 'documents.parts.text') }}</Button>
    </div>
    <div ref="pane" class="mat" role="region" :aria-label="t('documents.parts.pages', { title: document.title })" tabindex="0" @scroll.passive="onScroll" @focusin="inPages = true" @focusout="inPages = false">
      <div :key="key" class="pile" :data-comes="comes || undefined">
        <PageText v-if="asText && document.paper" :paper="document.paper" :marked="marked" :pointed="pointed" />
        <template v-else-if="sheets.length > 0">
          <div v-for="(sheet, index) in sheets" :key="index" class="page" :style="{ inlineSize: `${width}px` }"><Sheet :sheet="sheet" :marked="marked" :pointed="pointed" /></div>
        </template>
        <img v-else-if="picture" class="page" :src="picture" :alt="document.title" :style="{ inlineSize: `${width}px` }">
        <iframe v-else-if="pdf" class="viewer" :src="pdf" :title="document.title" />
        <EmptyState v-else-if="document.file" icon="file-text" :title="t('documents.parts.noPreview')" :description="t('documents.parts.noPreviewHint', { name: document.file.name, size: formatBytes(document.size, locale) })">
          <template #action><Button :href="document.file.url" :download="document.file.name"><template #icon><Icon name="download" /></template>{{ t('documents.parts.download') }}</Button></template>
        </EmptyState>
      </div>
    </div>
  </section>
</template>

<style scoped>
.pane { display: flex; flex-direction: column; min-inline-size: 0; min-block-size: 0; background: var(--ui-sunk); }
.tools { display: flex; align-items: center; gap: var(--ui-space-3); min-block-size: calc(var(--ui-control-h) + 2 * var(--ui-space-1)); padding-inline: var(--ui-space-4) var(--ui-space-2); }
.lead { flex: 1; min-inline-size: 0; }
.group { display: flex; align-items: center; }
.count, .percent { font-variant-numeric: tabular-nums; }
.count { padding-inline: var(--ui-space-1); color: var(--ui-ink-2); font-size: var(--ui-text-sm); white-space: nowrap; }
.percent { min-inline-size: 3.5rem; }
/* The pages scroll, the tools stay. Positioned, so that hidden words for screen readers scroll along
   and do not make the page behind it longer. */
.mat { position: relative; flex: 1; min-block-size: 0; overflow: auto; padding: var(--ui-space-1) var(--ui-space-5) var(--ui-space-6); scrollbar-gutter: stable; }
.mat:focus-visible { outline-offset: -2px; }
.pile { display: grid; justify-content: safe center; gap: var(--ui-space-4); min-block-size: 100%; align-content: start; }
.page { box-shadow: 0 0 0 1px var(--ui-paper-line), var(--ui-shadow-md); }
.viewer { inline-size: 100%; min-block-size: 70dvh; border: 0; }
.pile[data-comes] { animation: comes var(--ui-duration) var(--ui-ease-out) backwards; }
@keyframes comes { from { opacity: 0; translate: 0 var(--ui-travel-lg); } }
</style>
