<script setup lang="ts">
// PageViewer: the pages of a document, to read and to check: how large, which page, words to find, and
// marks that light up together with the fields beside it. The pages come from the slot or as pictures;
// they stay light paper in the dark theme. It fills the height it is given and scrolls inside.
import { computed, nextTick, onBeforeUnmount, onBeforeUpdate, ref, shallowRef, useSlots, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import EmptyState from '../../EmptyState/EmptyState.vue'
import Skeleton from '../../Skeleton/Skeleton.vue'
import FileFace from '../../FileTile/FileFace.vue'
import { useShortcuts, type Shortcut } from '../../shortcuts'
import { tempoOf } from '../../tempo'
import { useZoom, type Scale } from '../../zoom'
import { find, type Hit } from './find'
import PageBar from './PageBar.vue'
import PagePaper from './PagePaper.vue'
import PageSheet from './PageSheet.vue'
import PageThumbs from './PageThumbs.vue'
import { usePrinting } from './printing'
import { pageInView, sizeOf, useMarkLink, type MarkLink, type PageInfo, type PageMark } from './pages'

const props = withDefaults(defineProps<{
  /** How many, when the slot draws them, or one entry each: with a picture, a size of its own, a label. */
  pages: number | readonly PageInfo[]
  /** What the document is called: the name of the whole. */
  title: string
  /** Which document it is: with another one, the first page comes up. Another version of it is no other one, and leaves one at the place that is compared. */
  doc?: string | number | undefined
  /** The mark one came for: when a document comes up it is in sight, with as much above it as fits. Without it a document begins at its top. */
  opensAt?: string | undefined
  marks?: readonly PageMark[] | undefined
  /** From `useMarkLink()`, shared with the fields beside it. */
  link?: MarkLink | undefined
  /** Words can be looked for: only pages that are drawn have any. */
  searchable?: boolean | undefined
  /** Words that stand out on the pages without being looked for: what a search over many documents found in this one. */
  found?: readonly string[] | undefined
  /** The `data-mark` the words of `query` led to: looking begins there and not with the first on its page. */
  from?: string | undefined
  /** `auto`: a strip beside the pages where there is room, and behind the page number. `menu`: only there. */
  thumbnails?: 'auto' | 'menu' | 'none' | undefined
  /** The page is about this document: its keys work wherever the focus is. */
  main?: boolean | undefined
  /** The file itself, for when there is nothing to show of it. */
  file?: { name: string; size?: number | undefined; type?: string | undefined; href?: string | undefined } | undefined
  loading?: boolean | undefined
  /** Why the pages could not be loaded. */
  error?: string | undefined
  /** With `error`: the Button to try again. */
  onRetry?: (() => void) | undefined
}>(), { thumbnails: 'auto' })
const page = defineModel<number>('page', { default: 1 })
const zoomed = defineModel<Scale>('zoom', { default: 'auto' })
const asText = defineModel<boolean>('asText', { default: false })
const query = defineModel<string>('query', { default: '' })
/** Somebody is about to put a note down: the next press on a page is its place. */
const placing = defineModel<boolean>('placing', { default: false })
const emit = defineEmits<{
  /** A mark or a pin was pressed. The field that belongs to it has the focus already. */
  mark: [id: string]
  /** Where the note goes, in shares of the page. */
  place: [at: { page: number; x: number; y: number }]
}>()
defineSlots<{
  /** One page, drawn. `thumb`: the small one. `near`: it is in sight or will be soon, for what costs time to draw. */
  page?: (scope: { page: PageInfo; number: number; thumb: boolean; near: boolean }) => unknown
  /** All of it as running text, in the size and colours of the application. */
  text?: () => unknown
  /** Above the pages: "Version 3 of 4, not the current one". */
  lead?: () => unknown
  /** Before the tools: what the document is called, the way to the next one. */
  start?: () => unknown
  /** At the end of the tools: Download, Note. */
  tools?: () => unknown
}>()

const { t } = useI18n()
const slots = useSlots()
const root = ref<HTMLElement | null>(null)
const box = ref<HTMLElement | null>(null)
const { print, drop } = usePrinting(() => box.value, () => props.main && (list.value.length > 0 || state.value === 'text'), () => { ready.value = new Set(list.value.map((_, index) => index + 1)) })
const bar = ref<InstanceType<typeof PageBar> | null>(null)
const sheets = ref<{ root: HTMLElement | null }[]>([])
const reading = ref<{ root: HTMLElement | null } | null>(null)
const list = computed<readonly PageInfo[]>(() => (typeof props.pages === 'number' ? Array.from({ length: props.pages }, () => ({})) : props.pages))
/** Slots tell nobody that they have changed: the next document may have no text. */
const hasText = ref(slots['text'] !== undefined)
onBeforeUpdate(() => { hasText.value = slots['text'] !== undefined })
/** One without a text shows its pages, and their tools; the next one that has a text is read as text again. */
const textual = computed({ get: () => asText.value && hasText.value, set: (on) => { asText.value = on } })
const state = computed(() => (props.loading ? 'loading' : props.error ? 'failed' : list.value.length === 0 ? 'none' : textual.value ? 'text' : 'pages'))

// ---- How large ----
const zoom = useZoom(box, {
  chosen: zoomed,
  // The widest and the highest of them, so that a page lying down changes nothing for the next one.
  size: () => list.value.length === 0 ? sizeOf(undefined) : list.value.map(sizeOf).reduce((most, one) => ({ width: Math.max(most.width, one.width), height: Math.max(most.height, one.height) })),
  pull: (target) => target.closest('.ui-page-sheet') === null || target.closest('.ui-paper__picture') !== null,
})

// ---- Which page ----
/** Set while it goes to a page by itself: what passes on the way is not "the page one is on". */
let heading: ReturnType<typeof setTimeout> | undefined
const current = ref(page.value)
const still = (): boolean => !box.value || Number(getComputedStyle(box.value).getPropertyValue('--ui-motion')) === 0
function glide(top: number, left: number): void {
  const view = box.value
  if (!view) return
  // In a page from right to left the way to the left has a minus: the browser knows where it ends.
  const to = { top: Math.max(0, Math.min(top, view.scrollHeight - view.clientHeight)), left }
  clearTimeout(heading)
  heading = setTimeout(() => { heading = undefined }, 700)
  // Further than a page or two a scroll is a blur: it is simply there.
  // It ends with the scroll, or with the first touch of somebody who goes somewhere else meanwhile; the time is for browsers that tell neither.
  view.scrollTo?.({ ...to, behavior: still() || Math.abs(to.top - view.scrollTop) > view.clientHeight * 2.5 ? 'instant' : 'smooth' })
}
/** From here on a scroll is somebody's own. */
function arrived(): void {
  clearTimeout(heading)
  heading = undefined
}
/** Somebody takes the pages in hand: neither the way they were on nor a place that is still to be drawn matters any more. */
function takeOver(): void {
  arrived()
  awaited = undefined
  opening = false
}
function go(number: number): void {
  const wanted = Math.min(list.value.length, Math.max(1, number))
  const sheet = sheets.value[wanted - 1]?.root
  opening = false
  current.value = wanted
  page.value = wanted
  if (!box.value || !sheet) return
  const head = box.value.getBoundingClientRect().top + box.value.clientTop + (parseFloat(getComputedStyle(box.value).paddingTop) || 0)
  glide(box.value.scrollTop + sheet.getBoundingClientRect().top - head, box.value.scrollLeft)
  if (placing.value) aimAt(wanted, head)
}
watch(page, (wanted) => { if (wanted !== current.value) go(wanted) }, { flush: 'post' })
function scrolled(): void {
  const view = box.value
  if (!view || heading !== undefined || state.value !== 'pages') return
  const top = view.getBoundingClientRect().top
  const seen = view.scrollTop > 0 && view.scrollTop + view.clientHeight >= view.scrollHeight - 2 ? list.value.length : pageInView(sheets.value.map(({ root: sheet }) => (sheet?.getBoundingClientRect().top ?? 0) - top), view.clientHeight / 3)
  if (seen === current.value) return
  page.value = current.value = seen
  // A note is on its way: its target comes along to the page one is on.
  if (placing.value) aimAt(seen)
}
/** It has just come up, and nobody has gone anywhere in it yet. */
let opening = true
/** In a low viewer the top of a paper is its letterhead: down as far as the place needs, at once, for this is where it begins. */
function open(): void {
  const view = box.value
  const place = opening && props.opensAt !== undefined && list.value.length > 0 ? view?.querySelector(`.ui-page-sheet [data-mark="${CSS.escape(props.opensAt)}"], [data-mark-box="${CSS.escape(props.opensAt)}"]`) : undefined
  if (!view || !place) return
  const top = view.scrollTop + place.getBoundingClientRect().bottom - view.getBoundingClientRect().top - view.clientHeight + 24
  view.scrollTo?.({ top: Math.max(0, top), left: 0, behavior: 'instant' })
}
watch(zoomed, () => { opening = false })
/** The size it took by itself to show a place. */
let grown: Scale | undefined
watch(() => props.doc, async (_, before) => {
  // The first one comes to words that are looked for already, from a link.
  if (before === undefined) return
  drop()
  takeOver()
  if (grown !== undefined && zoomed.value === grown) zoomed.value = 'auto'
  grown = undefined
  current.value = page.value = 1
  query.value = ''
  placing.value = false
  await nextTick()
  box.value?.scrollTo?.({ top: 0, left: 0, behavior: 'instant' })
  opening = true
  open()
})
/** The page one comes to: there may be none yet. */
const first = page.value
const arrive = watch(state, async (now) => {
  if (now === 'loading') return
  void nextTick(() => arrive())
  await nextTick()
  if (first > 1) go(first)
  else open()
}, { immediate: true, flush: 'post' })
onBeforeUnmount(() => { clearTimeout(heading); watcher?.disconnect() })

/** Pages in sight or a screen away: these are drawn, for a slot that asks. Once drawn, always drawn. */
const ready = ref(new Set<number>([1]))
let watcher: IntersectionObserver | undefined
watch([box, sheets, () => list.value.length, state], () => {
  watcher?.disconnect()
  if (!box.value || typeof IntersectionObserver === 'undefined') return
  watcher = new IntersectionObserver((entries) => {
    const more = entries.filter(({ isIntersecting }) => isIntersecting).map(({ target }) => sheets.value.findIndex(({ root: sheet }) => sheet === target) + 1).filter((number) => number > 0 && !ready.value.has(number))
    if (more.length > 0) ready.value = new Set([...ready.value, ...more])
  }, { root: box.value, rootMargin: '100% 0px' })
  for (const { root: sheet } of sheets.value) if (sheet) watcher.observe(sheet)
}, { flush: 'post' })

// ---- Marks and what belongs to them ----
const own = useMarkLink()
const link = computed(() => props.link ?? own)
/** Where the last way led. */
let goal: Element | undefined
/** Brings a place into sight, in the middle, unless it is in sight already. Only the pages scroll. */
function bring(element: Element | null | undefined): void {
  const view = box.value
  if (!view || !element) return
  const [outer, inner] = [view.getBoundingClientRect(), element.getBoundingClientRect()]
  const edge = 24
  const across = inner.left >= outer.left && inner.right <= outer.right
  if (across && inner.top >= outer.top + edge && inner.bottom <= outer.bottom - edge) {
    // The way to another place would carry it out of sight again: it ends here.
    if (heading !== undefined && goal !== element) {
      arrived()
      view.scrollTo?.({ top: view.scrollTop, left: view.scrollLeft, behavior: 'instant' })
    }
    return
  }
  goal = element
  glide(view.scrollTop + inner.top - outer.top - (view.clientHeight - inner.height) / 2, across ? view.scrollLeft : view.scrollLeft + inner.left - outer.left - (view.clientWidth - inner.width) / 2)
  const number = sheets.value.findIndex(({ root: sheet }) => sheet?.contains(element)) + 1
  if (number > 0) current.value = page.value = number
}
/** From here on ten points of a paper are eight pixels and more: that can be read, and the whole page beside a form is worth more than larger letters. */
const legible = 0.6
/** The same, and near enough to be read: on a page that was made to fit a phone a figure is a line of five pixels. A size that somebody chose stays. */
async function near(element: Element | null | undefined): Promise<void> {
  const [view, sheet, was] = [box.value, element?.closest<HTMLElement>('.ui-page-sheet'), zoom.scale.value]
  if (!view || !element || !sheet || zoomed.value !== 'auto') return bring(element)
  const { left, top, width, height } = element.getBoundingClientRect()
  const scale = Math.min(1, (view.clientWidth - 48) * was / width)
  if (was >= legible || scale < was * 1.25) return bring(element)
  await zoom.to(scale, { x: left + width / 2, y: top + height / 2 })
  grown = zoomed.value
  bring(element)
  // It grows out of the place: where on the page that is stays plain.
  const [now, outer, tempo] = [element.getBoundingClientRect(), sheet.getBoundingClientRect(), tempoOf(sheet, '--ui-duration', '--ui-ease-out')]
  if (tempo) sheet.animate([{ scale: was / scale }, { scale: 1 }].map((frame) => ({ ...frame, transformOrigin: `${now.left + now.width / 2 - outer.left}px ${now.top + now.height / 2 - outer.top}px` })), tempo)
}
/** A place on a page that is not drawn yet, for the slot waits until it is near: it is gone to as soon as it is there. */
let awaited: string | undefined
async function seek(id: string): Promise<void> {
  await nextTick()
  const there = [...box.value?.querySelectorAll<HTMLElement>('[data-mark-box]') ?? []].find(({ dataset }) => dataset['markBox'] === id)
  if (there) {
    awaited = undefined
    return near(there)
  }
  const mark = props.marks?.find((one) => one.id === id)
  if (!mark || awaited === id) return
  if (mark.box || mark.at) {
    // A pin, or a place on a picture, is no word of the text: the pages come back for it.
    if (state.value !== 'text') return
    textual.value = false
    await nextTick()
    return textual.value ? undefined : seek(id)
  }
  awaited = id
  ready.value = new Set(mark.page ? [...ready.value, mark.page] : list.value.map((_, index) => index + 1))
}
watch(() => link.value.wish.value, (wish) => {
  awaited = undefined
  opening = false
  if (wish) void seek(wish.id)
})
function press(id: string): void {
  link.value.follow(id)
  emit('mark', id)
}

// ---- Words ----
const finding = ref(query.value !== '')
const hits = shallowRef<readonly Hit[]>([])
const at = ref(0)
/** Gone to by a press, not come up while somebody types: what stands there is said with its number. */
const stepped = ref(false)
const said = computed(() => {
  const hit = stepped.value ? hits.value[at.value] : undefined
  const label = hit && list.value[hit.page - 1]?.label
  return hit && (label ? `${label}: ${hit.around}` : t('ui.findHere', { page: hit.page, text: hit.around }))
})
const words = computed(() => (finding.value && state.value !== 'none' ? query.value : ''))
const texts = () => (state.value === 'text' ? [reading.value] : sheets.value).map((sheet) => sheet?.root?.querySelector('.ui-paper__drawn, .ui-pages__text'))
/** Where one came from with these words; other words are looked for from where one is. */
let led = props.from
/** The first one from the page one is on, or from the place the words led to: nobody is thrown back to the beginning. */
function firstHit(): number {
  const place = led === undefined ? undefined : texts().map((text) => text?.querySelector(`[data-mark="${CSS.escape(led!)}"]`)).find(Boolean)
  const from = place ? hits.value.findIndex(({ at: text }) => place.contains(text) || (place.compareDocumentPosition(text) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0) : -1
  return from >= 0 ? from : hits.value.findIndex((hit) => hit.page >= current.value)
}
async function look(): Promise<void> {
  await nextTick()
  hits.value = words.value === '' ? [] : find(texts(), words.value)
  at.value = Math.max(0, firstHit())
  await nextTick()
  bring(box.value?.querySelector('.ui-marks__hit[data-now]'))
}
/** The same words on pages that say more by now, for they are drawn only since somebody looks for some: one stays at the place one is at. */
function again(): void {
  const was = hits.value[at.value]
  const before = was ? hits.value.filter(({ page: number }) => number === was.page).indexOf(was) : 0
  hits.value = find(texts(), words.value)
  const start = was ? hits.value.findIndex(({ page: number }) => number === was.page) : firstHit()
  at.value = Math.min(Math.max(0, start) + before, Math.max(0, hits.value.length - 1))
  if (!was) void nextTick(() => bring(box.value?.querySelector('.ui-marks__hit[data-now]')))
}
watch([words, state, () => props.doc], () => void look(), { immediate: true, flush: 'post' })
watch(query, (now) => { stepped.value = false; led = undefined; if (now !== '') finding.value = true })
watch(finding, (on) => { if (!on) query.value = '' })
async function step(way: 1 | -1): Promise<void> {
  if (hits.value.length === 0) return
  at.value = (at.value + way + hits.value.length) % hits.value.length
  stepped.value = true
  await nextTick()
  await near(box.value?.querySelector('.ui-marks__hit[data-now]'))
}
/** What was found before one came here; a search of one's own takes its place. */
const foundHere = shallowRef<readonly Hit[]>([])
async function mark(): Promise<void> {
  await nextTick()
  foundHere.value = state.value === 'none' ? [] : (props.found ?? []).flatMap((word) => find(texts(), word, true))
}
watch([() => props.found?.join('\n'), state, () => props.doc], () => void mark(), { immediate: true, flush: 'post' })
/** A page of another size breaks its lines at other words. All pages say so at once. */
let moving = false
function moved(): void {
  if (awaited !== undefined) void seek(awaited)
  open()
  if (moving || (words.value === '' && !props.found?.length)) return
  moving = true
  void nextTick(() => {
    moving = false
    void mark()
    if (words.value !== '') again()
  })
}
const hitsOn = (number: number) => words.value === '' ? foundHere.value.flatMap((hit) => (hit.page === number ? hit.boxes.map((one) => ({ box: one, now: false })) : [])) : hits.value.flatMap((hit, index) => (hit.page === number ? hit.boxes.map((one) => ({ box: one, now: index === at.value })) : []))

// ---- A note ----
const aim = ref<{ page: number; x: number; y: number }>()
watch(placing, (on, was) => {
  if (!on) {
    if (!was) return
    aim.value = undefined
    // The target is gone: on to the pages, where Tab finds the pin, unless the note has the focus already.
    return void nextTick(() => { if (document.activeElement === document.body) box.value?.focus({ preventScroll: true }) })
  }
  asText.value = false
  finding.value = false
  void nextTick(() => aimAt(current.value))
}, { immediate: true })
/** In the middle of what is seen of a page, so that the arrow keys start where the eyes are. `top`: where the page will be, on its way there. */
function aimAt(number: number, top?: number): void {
  const [view, sheet] = [box.value?.getBoundingClientRect(), sheets.value[number - 1]?.root?.getBoundingClientRect()]
  if (!view || !sheet) return
  const middle = (from: number, to: number, start: number, size: number): number => (size > 0 ? Math.min(1, Math.max(0, ((Math.max(from, start) + Math.min(to, start + size)) / 2 - start) / size)) : 0.5)
  aim.value = { page: number, x: middle(view.left, view.right, sheet.left, sheet.width), y: middle(view.top, view.bottom, top ?? sheet.top, sheet.height) }
}
function aimBy(where: { page: number; x: number; y: number }, byKey: boolean): void {
  aim.value = where
  if (byKey) void nextTick(() => bring(box.value?.querySelector('.ui-page-sheet__target')))
}
function put(number: number, where: { x: number; y: number }): void {
  placing.value = false
  emit('place', { page: number, ...where })
}

// ---- Keys ----
useShortcuts(() => props.title, computed<Shortcut[]>(() => {
  const pages = state.value === 'pages'
  return [
    { keys: ']', label: t('ui.nextPage'), when: pages && page.value < list.value.length, repeat: true, run: () => go(page.value + 1) },
    { keys: '[', label: t('ui.previousPage'), when: pages && page.value > 1, repeat: true, run: () => go(page.value - 1) },
    { keys: '+', label: t('ui.zoomIn'), when: pages && zoom.larger.value !== undefined, repeat: true, run: () => void zoom.to(zoom.larger.value!) },
    { keys: '-', label: t('ui.zoomOut'), when: pages && zoom.smaller.value !== undefined, repeat: true, run: () => void zoom.to(zoom.smaller.value!) },
    { keys: '0', label: t('ui.fitWidth'), when: pages, run: () => void zoom.to('auto') },
    ...(props.searchable ? [{ keys: 'mod+f', inFields: true, label: t('ui.findInPages'), when: pages || state.value === 'text', run: () => { if (finding.value) bar.value?.into(); else finding.value = true } } as const] : []),
  ]
}), props.main ? {} : { scope: root })
defineExpose({ go, zoomTo: zoom.to, print })
</script>

<template>
  <div ref="root" class="ui-pages" role="group" :aria-label="title" :aria-busy="loading || undefined" :data-state="state">
    <PageBar
      v-if="state === 'pages' || state === 'text'" ref="bar" v-model:as-text="textual" v-model:finding="finding" v-model:query="query"
      :pages="list" :page="page" :zoom="zoom" :chosen="zoomed" :has-text="hasText" :searchable="searchable" :placing="placing" :thumbnails="thumbnails !== 'none'"
      :hits="words === '' ? undefined : { at: at + 1, of: hits.length, said }" @go="go" @step="step" @cancel="placing = false"
    >
      <template #thumb="{ page: info, number }"><slot name="page" :page="info" :number="number" :thumb="true" :near="true" /></template>
      <template v-if="$slots.start" #start><slot name="start" /></template>
      <template #tools><slot name="tools" /></template>
    </PageBar>
    <div v-else-if="state === 'loading' || $slots.start || $slots.tools" class="ui-pages__bar"><div v-if="$slots.start" class="ui-pages__start"><slot name="start" /></div><Skeleton v-if="state === 'loading'" width="6rem" /><slot v-else name="tools" /></div>
    <div v-if="$slots.lead" class="ui-pages__lead"><slot name="lead" /></div>

    <div class="ui-pages__body">
      <PageThumbs v-if="thumbnails === 'auto' && state === 'pages' && list.length > 1" class="ui-pages__strip" :pages="list" :current="page" @go="go">
        <template #default="{ page: info, number }"><slot name="page" :page="info" :number="number" :thumb="true" :near="true" /></template>
      </PageThumbs>

      <div ref="box" class="ui-pages__box" :data-many="list.length > 6 || undefined" tabindex="0" role="region" :aria-label="state === 'text' ? t('ui.asText') : t('ui.pages')" v-on="state === 'pages' ? zoom.on : {}" @scroll.passive="scrolled" @scrollend.passive="arrived" @wheel.passive="takeOver" @touchstart.passive="takeOver" @pointerdown="takeOver" @keydown="takeOver">
        <template v-if="state === 'pages'">
          <PageSheet
            v-for="(info, index) in list" :key="index" ref="sheets" data-zoomed role="group" :aria-label="info.label ?? t('ui.pageOf', { page: index + 1, total: list.length })"
            class="ui-pages__sheet" :style="{ inlineSize: `${sizeOf(info).width * zoom.scale.value}px`, '--_scale': Math.min(1, zoom.scale.value) }" :number="index + 1" :marks="marks ?? []" :hits="hitsOn(index + 1)" :searched="words !== '' || foundHere.length > 0" :lit="link.lit.value" @moved="moved"
            :placing="placing" :aim="aim?.page === index + 1 ? aim : undefined"
            @light="link.point" @press="press" @aim="(where, byKey) => aimBy({ page: index + 1, ...where }, byKey)" @put="(where) => put(index + 1, where)" @cancel="placing = false"
          >
            <PagePaper :key="doc ?? ''" class="ui-pages__paper" :page="info"><slot name="page" :page="info" :number="index + 1" :thumb="false" :near="ready.has(index + 1) || words !== ''" /></PagePaper>
          </PageSheet>
        </template>
        <PageSheet v-else-if="state === 'text'" ref="reading" class="ui-pages__reading" :number="1" :marks="(marks ?? []).filter((mark) => !mark.at && !mark.box)" :hits="hitsOn(1)" :searched="words !== '' || foundHere.length > 0" :lit="link.lit.value" @moved="moved" @light="link.point" @press="press">
          <div class="ui-pages__text"><slot name="text" /></div>
        </PageSheet>
        <PagePaper v-else-if="state === 'loading'" class="ui-pages__sheet" :style="{ inlineSize: `min(100%, ${sizeOf(list[0]).width}px)` }" :page="{ ...list[0], src: undefined }">
          <div class="ui-pages__skeleton"><Skeleton width="38%" /><Skeleton :lines="3" /><Skeleton :lines="6" /><Skeleton :lines="4" /></div>
        </PagePaper>
        <div v-else class="ui-pages__notice">
          <EmptyState v-if="state === 'failed'" kind="failed" :title="t('ui.pagesNotLoaded')" :description="error">
            <template v-if="onRetry" #action><Button @click="onRetry">{{ t('ui.retry') }}</Button></template>
          </EmptyState>
          <FileFace v-else v-bind="file ?? { name: title }" />
        </div>
      </div>
    </div>
  </div>
</template>

<style>
/* The other side of a mark: the field, the row or the check that has `v-bind="link.of(id)"`. While the
   pointer is on its place on the page it lies on the ground of what is chosen; a focus that can be seen says so itself. */
[data-mark-of] { border-radius: var(--ui-radius-control); transition: background-color var(--ui-duration-fast) var(--ui-ease-out), box-shadow var(--ui-duration-fast) var(--ui-ease-out); }
[data-mark-of][data-lit]:not(:has(:focus-visible)) { background-color: var(--ui-selected); box-shadow: 0 0 0 var(--ui-space-1) var(--ui-selected); }

/* printing.ts: the pages, alone, from edge to edge of the sheet; as text with a margin. */
.ui-pages-print { display: none; }
@page ui-pages { size: A4; margin: 0; }
@media print {
  .ui-pages-print { display: block; page: ui-pages; print-color-adjust: exact; }
  /* Nothing comes in on paper. */
  .ui-pages-print * { animation: none !important; }
  .ui-pages-print .ui-paper__picture { opacity: 1 !important; }
  .ui-pages-print .ui-pages__reading { max-inline-size: none; padding: 20mm; }
  body:has(> .ui-pages-print) > :not(.ui-pages-print) { display: none !important; }
}
</style>

<style scoped>
.ui-pages { container-type: inline-size; display: flex; flex-direction: column; block-size: 100%; min-block-size: 0; max-block-size: 100dvh; overflow: clip; background: var(--ui-surface); color: var(--ui-ink); }
.ui-pages__bar { display: flex; align-items: center; gap: var(--ui-space-1); min-block-size: calc(var(--ui-control-h-sm) + 2 * var(--ui-space-2)); padding: var(--ui-space-2) var(--ui-space-3); border-block-end: 1px solid var(--ui-border); }
.ui-pages__start { flex: 1; min-inline-size: 0; }
.ui-pages__lead { flex: none; padding: var(--ui-space-2) var(--ui-space-3); border-block-end: 1px solid var(--ui-border); }
.ui-pages__body { flex: 1; display: flex; min-block-size: 0; }
.ui-pages .ui-pages__body > .ui-pages__strip { display: none; flex: none; inline-size: 7rem; border-inline-end: 1px solid var(--ui-border); }
@container (min-width: 52rem) { .ui-pages .ui-pages__body > .ui-pages__strip { display: flex; } }
/* The ground under the paper. Pages stand in the middle, and a wide one can still be scrolled to its start. */
.ui-pages__box { flex: 1; min-inline-size: 0; overflow: auto; overscroll-behavior: contain; scrollbar-gutter: stable; touch-action: pan-x pan-y; display: flex; flex-direction: column; align-items: safe center; gap: var(--ui-space-4); padding: var(--ui-space-6); background: var(--ui-sunk); }
@container (max-width: 40rem) { .ui-pages__box { padding: var(--ui-space-3); gap: var(--ui-space-3); } }
.ui-pages__box:focus-visible { outline: 2px solid var(--ui-focus); outline-offset: -2px; }
.ui-pages__box[data-pulling] { cursor: grabbing; }
.ui-pages__sheet { flex: none; color-scheme: light; forced-color-adjust: none; box-shadow: var(--ui-shadow-sm); }
/* A long document: what is out of sight is not drawn, and can still be found with the browser's own search. */
.ui-pages__box[data-many] .ui-pages__paper { content-visibility: auto; }
/* Another document is the same sheet with other content. */
.ui-pages__paper > :deep(*) { animation: ui-pages-in var(--ui-duration) var(--ui-ease-out); }
@keyframes ui-pages-in { from { opacity: 0; } }

[data-state="text"] .ui-pages__box { background: var(--ui-surface); }
.ui-pages__reading { inline-size: 100%; max-inline-size: 40rem; isolation: isolate; font-size: var(--ui-text-md); line-height: var(--ui-leading); }
/* Margins stay inside, so that a place in the text is the same place in what lies behind it. */
.ui-pages__text { display: flow-root; }
/* Paragraphs keep apart and a heading keeps to what it is over. */
.ui-pages__text > :deep(p) { margin-block-start: var(--ui-space-3); }
.ui-pages__text > :deep(:is(h2, h3, h4)) { margin-block: var(--ui-space-6) var(--ui-space-1); font-size: var(--ui-text-md); }
.ui-pages__text > :deep(:is(h2, h3, h4) + p) { margin-block-start: 0; }
.ui-pages__text > :deep(:first-child) { margin-block-start: 0; }
.ui-pages__reading :deep(.ui-marks) { z-index: -1; }
.ui-pages__reading :deep(:is(.ui-marks__mark, .ui-marks__hit)) { background: var(--ui-selected); box-shadow: 0 0 0 2px var(--ui-selected); mix-blend-mode: normal; }

.ui-pages__skeleton { position: absolute; inset: 0; display: grid; align-content: start; gap: calc(10 * var(--mm)); padding: calc(24 * var(--mm)) calc(20 * var(--mm)); }
.ui-pages__notice { flex: 1; display: grid; place-content: center; padding: var(--ui-space-6) var(--ui-space-4); }

@media print {
  .ui-pages, .ui-pages__body, .ui-pages__box { display: block; block-size: auto; max-block-size: none; overflow: visible; padding: 0; background: none; }
  .ui-pages__strip, .ui-pages__lead, .ui-pages > :first-child, .ui-pages__sheet > :deep(.ui-marks) { display: none; }
  .ui-pages__sheet { inline-size: 100% !important; box-shadow: none; break-inside: avoid; break-after: page; }
  .ui-pages__sheet:last-child { break-after: auto; }
  .ui-pages__box[data-many] .ui-pages__paper { content-visibility: visible; }
}
</style>
