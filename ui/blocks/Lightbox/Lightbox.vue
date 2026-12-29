<script setup lang="ts">
// Lightbox: a picture, a page or a file large, over the page it stands on, and the way to the next one.
// It is dark in every theme, so that only the picture has a colour. It grows out of its tile and goes
// back into it. What is not a picture comes from the slot, or says what it is and offers itself to save.
import { Comment, computed, Fragment, nextTick, onBeforeUnmount, ref, useSlots, watch, type VNode } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import FileFace from '../../FileTile/FileFace.vue'
import FileName from '../../FileTile/FileName.vue'
import FileSheet from '../../FileTile/FileSheet.vue'
import { drawable, kindOf } from '../../FileTile/file'
import Icon from '../../Icon/Icon.vue'
import { formatPercent } from '../../format'
import { controlsIn } from '../../focus'
import { useModal } from '../../modal'
import { useShortcuts, type Shortcut } from '../../shortcuts'
import { swipe } from '../../swipe'
import { useZoom, type Scale, type Size } from '../../zoom'
import { fly, placeOf, tileOf, type Frame } from './flight'

export interface LightboxItem {
  id: string
  /** The name of the file: "street-side.jpg". */
  name: string
  /** The large picture. Without it the slot `item` shows it, or its name and Download stand there. */
  src?: string | undefined
  /** What is to be seen, for somebody who does not see it. */
  alt?: string | undefined
  /** A small one: in the strip, and in place of the large one until that is there. */
  thumb?: string | undefined
  /** At 100%, in CSS pixels, where the server knows: then nothing jumps. */
  width?: number | undefined
  height?: number | undefined
  /** Bytes. */
  size?: number | undefined
  type?: string | undefined
  /** Where the file itself can be had. */
  href?: string | undefined
}

const props = defineProps<{
  items: readonly LightboxItem[]
  /** What they are together: "Pictures of job 2214". */
  label: string
}>()
/** The `id` of the one that is shown; undefined: closed. */
const shown = defineModel<string | undefined>()
defineSlots<{
  /** What is not a picture: a PageViewer with the document, a film. Where it draws nothing the file says what it is. */
  item?: (scope: { item: LightboxItem; /** `aside` is open beside it: what stands there need not be said here. */ details: boolean }) => unknown
  /** In the strip, for one without a picture: its first page drawn small. */
  thumb?: (scope: { item: LightboxItem }) => unknown
  /** Beside it: who took it and when, and what can be done with it. */
  aside?: (scope: { item: LightboxItem }) => unknown
  /** Small ghost Buttons at the top. */
  actions?: (scope: { item: LightboxItem; /** As in `item`. */ details: boolean }) => unknown
}>()

const { t, locale } = useI18n()
const slots = useSlots()
const dialog = ref<HTMLDialogElement | null>(null)
const stage = ref<HTMLElement | null>(null)
const strip = ref<HTMLElement | null>(null)

const at = computed(() => props.items.findIndex(({ id }) => id === shown.value))
/** What stays to be seen while it closes. */
const last = ref<LightboxItem>()
const item = computed(() => props.items[at.value] ?? last.value)
watch(() => props.items[at.value], (now) => { if (now) last.value = now }, { immediate: true })
// The one that is shown was taken away: the next one moves up, and after the last one it closes. By their ids, for a list may also lose one in place.
watch(() => props.items.map(({ id }) => id), (now, before) => {
  const was = shown.value === undefined ? -1 : before.indexOf(shown.value)
  if (was >= 0 && at.value < 0) shown.value = now[Math.min(was, now.length - 1)]
})
/** Never without something to show, nor with another file than the one that was asked for: an `id` that is not in the list yet, of a link, opens when its file is there. */
const open = computed({ get: () => at.value >= 0, set: (on) => { if (!on && at.value >= 0) shown.value = undefined } })
/** What had the focus when it opened: its list is the one to come from and to go back to. */
let opener: Element | null = null
/** Back to the tile of the one that was shown last, not to the one it was opened with: there it went. */
const modal = useModal(dialog, open, { closed: () => {
  const place = last.value && placeOf(last.value.id, opener)
  if (place) controlsIn(place)[0]?.focus()
} })

// ---- The picture ----
const isPicture = computed(() => item.value?.src !== undefined)
/** The original itself, that this browser does not draw: another try will not do either. A picture the server made of it is one like any other. */
const undrawable = computed(() => item.value?.type !== undefined && item.value.src === item.value.href && kindOf(item.value.name, item.value.type) === 'image' && !drawable(item.value.type))
/** Sizes as the files said them, and a guess in the right proportions from the tile until then. */
const sizes = ref<Record<string, Size>>({})
const guesses = ref<Record<string, Size & { src: string }>>({})
const size = computed<Size | undefined>(() => {
  const now = item.value
  if (!now) return undefined
  return now.width && now.height ? { width: now.width, height: now.height } : sizes.value[now.id] ?? guesses.value[now.id]
})
const face = computed(() => ({ name: item.value?.name ?? '', size: item.value?.size, type: item.value?.type, href: item.value?.href }))
/** A slot for documents knows nothing of a drawing: with only comments in it there is nothing to see. */
const drawn = (nodes: unknown): boolean => Array.isArray(nodes) && (nodes as VNode[]).some((node) => node.type !== Comment && (node.type !== Fragment || drawn(node.children)))
/** What stands on the stage: a picture, what the slot draws, or the file with its Download. */
const shows = (): 'picture' | 'own' | 'face' => (isPicture.value ? (state.value === 'failed' ? 'face' : 'picture') : drawn(slots.item?.({ item: item.value!, details: details.value })) ? 'own' : 'face')
const placeholder = computed(() => item.value && (item.value.thumb ?? guesses.value[item.value.id]?.src))
const state = ref<'loading' | 'there' | 'failed'>('loading')
/** Whose state it is. Opened again while it still leaves, its picture is there, and says so no second time. */
let about: string | undefined
const tries = ref(0)
function loaded(event: Event): void {
  const { naturalWidth, naturalHeight } = event.target as HTMLImageElement
  if (item.value && naturalWidth > 0) sizes.value = { ...sizes.value, [item.value.id]: { width: naturalWidth, height: naturalHeight } }
  state.value = 'there'
  for (const near of [props.items[at.value + 1], props.items[at.value - 1]]) if (near?.src && typeof Image !== 'undefined') new Image().src = near.src
}

const chosen = ref<Scale>('auto')
const zoom = useZoom(stage, { chosen, size: () => size.value, auto: 'whole', pull: () => isPicture.value })

/** A step smaller. Below the last one the whole picture still fits only where it is not as large as a photograph of today: then that is the end of the way. */
const canSmaller = computed(() => zoom.smaller.value !== undefined || zoom.beyond.value)
const smaller = (): Promise<void> => zoom.to(zoom.smaller.value ?? 'auto')
/** Never smaller than the whole picture: on a phone that is as small as it helps. */
async function back(): Promise<void> {
  await smaller()
  if (!zoom.beyond.value) await zoom.to('auto')
}

/** Nothing while the size is only a guess. */
const percent = computed(() => (item.value && (item.value.width || sizes.value[item.value.id]) ? formatPercent(zoom.scale.value, locale.value) : ''))

// ---- From one to the next ----
/** A ring round the whole picture is for those who came by keyboard. Safari draws it after a press of the mouse, too. */
const byKey = ref(false)
/** The side the next one comes from. */
const turn = ref<'on' | 'back'>()
function go(way: 1 | -1): void {
  const next = props.items[at.value + way]
  if (next) shown.value = next.id
}
watch([shown, open], ([now, on], [before, was]) => {
  if (!on || now === undefined) return
  chosen.value = 'auto'
  if (about !== now) state.value = 'loading'
  about = now
  const from = was ? props.items.findIndex(({ id }) => id === before) : -1
  turn.value = from < 0 ? undefined : at.value > from ? 'on' : 'back'
  if (!was) {
    byKey.value = document.activeElement?.matches(':focus-visible') ?? false
    opener = document.activeElement
    const image = tileOf(now, opener)?.image
    if (image && image.naturalWidth > 0) {
      const larger = 4000 / image.naturalWidth
      guesses.value = { ...guesses.value, [now]: { width: image.naturalWidth * larger, height: image.naturalHeight * larger, src: image.currentSrc || image.src } }
    }
  }
}, { flush: 'pre' })
watch([shown, strip], async () => {
  await nextTick()
  const now = strip.value?.querySelector<HTMLElement>('[aria-current]')
  if (!strip.value || !now) return
  // One stop for Tab, however many they are: with the arrows the focus goes along.
  if (strip.value.contains(document.activeElement)) now.focus({ preventScroll: true })
  const calm = getComputedStyle(strip.value).getPropertyValue('--ui-motion').trim() === '0'
  strip.value.scrollTo?.({ left: now.offsetLeft - (strip.value.clientWidth - now.offsetWidth) / 2, behavior: turn.value && !calm ? 'smooth' : 'instant' })
}, { flush: 'post' })

// ---- Out of the tile and back ----
const flying = ref(false)
const picture = (): HTMLElement | null => stage.value?.querySelector('.ui-lightbox__picture') ?? null
let pulled: Frame | undefined
watch(open, async (on) => {
  const id = on ? shown.value : last.value?.id
  const tile = id === undefined ? undefined : tileOf(id, opener)
  if (on) {
    await nextTick()
    // Left over from the last flight, home into its tile.
    if (stage.value) delete stage.value.dataset['flying']
  }
  const large = picture()
  if (tile && large && (on || !zoom.beyond.value)) {
    // What scrolls cuts off: not while it flies over the edge of its box.
    flying.value = true
    if (stage.value) stage.value.dataset['flying'] = ''
    fly(large, tile, on ? 'in' : 'out', on ? undefined : pulled)
    await ended(large)
    if (stage.value && open.value) delete stage.value.dataset['flying']
    flying.value = false
  }
  if (on) return
  // Gone from the screen: nothing of it stays, or a document in it would still answer to Find and Print.
  await ended(dialog.value)
  if (!open.value) last.value = about = undefined
}, { flush: 'post' })
const ended = (element: HTMLElement | null): Promise<unknown> => Promise.allSettled((element?.getAnimations?.() ?? []).map((motion) => motion.finished))
/** Closed for good: the last flight is taken off, or the picture would stay small. */
watch(open, (on) => { if (on) { for (const motion of picture()?.getAnimations?.() ?? []) motion.cancel(); pulled = undefined } }, { flush: 'post' })

/** Where a press on the dark ground began. */
const ground = ref<HTMLElement | null>(null)
let began: PointerEvent | undefined
/** A press beside the picture closes: it is what everybody tries first. Not the end of a pull, and not while something larger than the screen is moved about. */
function beside(event: MouseEvent): void {
  if (began && Math.hypot(event.clientX - began.clientX, event.clientY - began.clientY) < 8 && !(isPicture.value && zoom.beyond.value)) modal.close()
}
/** Ends a swipe wherever the finger is: what it pushed is not there any more, and the next one is not meant. */
let stop = (): void => undefined
watch([() => item.value?.id, open], () => stop(), { flush: 'sync' })
onBeforeUnmount(() => stop())
function press(event: PointerEvent): void {
  began = event.target === ground.value ? event : undefined
  const element = picture() ?? stage.value?.querySelector<HTMLElement>('.ui-lightbox__face')
  if (event.pointerType === 'mouse' || !element || zoom.beyond.value) return
  const rtl = getComputedStyle(element).direction === 'rtl'
  const [on, back] = rtl ? (['right', 'left'] as const) : (['left', 'right'] as const)
  // What is higher than its place scrolls up and down.
  const scrolls = stage.value!.scrollHeight > stage.value!.clientHeight + 1
  stop = swipe(event, element, [...(props.items[at.value + 1] ? [on] : []), ...(props.items[at.value - 1] ? [back] : []), ...(scrolls ? [] : ['down' as const])], (way) => {
    if (way === 'down') modal.close()
    else go(way === on ? 1 : -1)
  })
}
/** Heard before the swipe ends and lets go of it. */
function release(): void {
  const element = picture()
  pulled = element?.dataset['swiping'] === undefined ? undefined : element.getBoundingClientRect()
}
function twice(event: MouseEvent): void {
  if (isPicture.value && (event.target as Element).closest('.ui-lightbox__picture')) zoom.closer({ x: event.clientX, y: event.clientY })
}

/** Its Button goes with the press: the focus stays with the picture. */
function again(): void {
  tries.value += 1
  state.value = 'loading'
  stage.value?.focus()
}

const facts = ref(typeof matchMedia !== 'undefined' && matchMedia('(min-width: 64rem)').matches)
const details = computed(() => facts.value && slots.aside !== undefined)

const position = computed(() => t('ui.positionOf', { n: props.items.findIndex(({ id }) => id === item.value?.id) + 1, total: props.items.length }))
/** The focus is in something that can be scrolled to the side: a page of a document that was made larger. */
function sideways(): boolean {
  for (let element = document.activeElement; element && element !== stage.value && stage.value?.contains(element); element = element.parentElement) {
    if (element.scrollWidth > element.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(element).overflowX)) return true
  }
  return false
}
// Asked anew with every key: where the focus is, no computed knows.
useShortcuts(() => props.label, (): Shortcut[] => {
  const free = open.value && (strip.value?.contains(document.activeElement) || (!(isPicture.value && zoom.beyond.value) && !sideways()))
  const rtl = dialog.value !== null && getComputedStyle(dialog.value).direction === 'rtl'
  return !open.value ? [] : [
    // With something larger than the screen the arrows move it, as they move everything that scrolls.
    { keys: rtl ? 'arrowleft' : 'arrowright', label: t('ui.next'), when: free && at.value < props.items.length - 1, repeat: true, run: () => go(1) },
    { keys: rtl ? 'arrowright' : 'arrowleft', label: t('ui.previous'), when: free && at.value > 0, repeat: true, run: () => go(-1) },
    ...(isPicture.value ? [
      { keys: '+', label: t('ui.zoomIn'), when: zoom.larger.value !== undefined, repeat: true, run: () => void zoom.to(zoom.larger.value!) },
      { keys: '-', label: t('ui.zoomOut'), when: canSmaller.value, repeat: true, run: () => void smaller() },
      { keys: '0', label: t('ui.fitPicture'), run: () => void zoom.to('auto') },
    ] as const : []),
  ]
})
</script>

<template>
  <dialog ref="dialog" class="ui-lightbox ui-modal" :aria-label="label" v-bind="modal.bind.value" @keydown.tab="byKey = true">
    <template v-if="item">
      <header class="ui-lightbox__bar">
        <p class="ui-lightbox__title"><FileName class="ui-lightbox__name" :name="item.name" :lines="2" /><span v-if="items.length > 1" class="ui-lightbox__position">{{ position }}</span></p>
        <div v-if="isPicture && state !== 'failed'" class="ui-lightbox__zoom">
          <Button variant="ghost" :label="t('ui.zoomOut')" :disabled="!canSmaller" @click="smaller"><template #icon><Icon name="minus" /></template></Button>
          <Button variant="ghost" class="ui-lightbox__scale" :aria-label="`${percent}, ${t(chosen === 'auto' ? 'ui.actualSize' : 'ui.fitPicture')}`" :disabled="percent === ''" @click="zoom.to(chosen === 'auto' ? 1 : 'auto')">{{ percent }}</Button>
          <Button variant="ghost" :label="t('ui.zoomIn')" :disabled="!zoom.larger.value" @click="zoom.larger.value && zoom.to(zoom.larger.value)"><template #icon><Icon name="plus" /></template></Button>
        </div>
        <div class="ui-lightbox__tools">
          <slot name="actions" :item="item" :details="details" />
          <Button v-if="item.href && shows() !== 'face'" variant="ghost" :label="t('ui.download')" :href="item.href" :download="item.name"><template #icon><Icon name="download" /></template></Button>
          <Button v-if="slots.aside" variant="ghost" :label="t('ui.details')" :aria-pressed="facts" @click="facts = !facts"><template #icon><Icon name="info" /></template></Button>
          <Button variant="ghost" data-modal-close :label="t('ui.close')" @click="modal.close"><template #icon><Icon name="x" /></template></Button>
        </div>
      </header>

      <div class="ui-lightbox__middle">
        <div class="ui-lightbox__view">
          <div
            ref="stage" class="ui-lightbox__stage" :data-beyond="(isPicture && zoom.beyond.value) || undefined" :data-turn="flying ? undefined : turn" :data-ring="byKey || undefined" :tabindex="isPicture ? 0 : -1" autofocus role="region" :aria-label="item.name"
            v-on="isPicture ? zoom.on : {}" @pointerdown="press" @pointerup.capture="release" @dblclick="twice"
          >
            <!-- For the mouse and the finger only: with keys and by ear it is Close and Escape. -->
            <button ref="ground" type="button" class="ui-lightbox__ground" tabindex="-1" aria-hidden="true" @mousedown.prevent @click="beside" />
            <div v-if="shows() === 'face'" :key="`face:${item.id}`" class="ui-lightbox__face">
              <FileFace v-bind="face" :why="isPicture && !undrawable ? t('ui.pictureNotLoaded') : undefined"><Button v-if="isPicture && !undrawable" @click="again">{{ t('ui.retry') }}</Button></FileFace>
            </div>
            <div v-else-if="isPicture" :key="item.id" class="ui-lightbox__picture" data-zoomed :style="size ? { inlineSize: `${zoom.width.value}px`, blockSize: `${zoom.height.value}px` } : undefined">
              <img v-if="placeholder && state !== 'there'" :src="placeholder" alt="" class="ui-lightbox__placeholder">
              <img :key="tries" :src="item.src" :alt="item.alt ?? item.name" draggable="false" :data-state="state" @load="loaded" @error="state = 'failed'">
              <span v-if="state === 'loading'" class="ui-lightbox__wait"><Icon name="loader-circle" busy /></span>
            </div>
            <div v-else :key="`item:${item.id}`" class="ui-lightbox__own"><slot name="item" :item="item" :details="details" /></div>
          </div>
          <!-- For one finger: the bar of a phone has no room for them, and not every hand can pinch. -->
          <div v-if="shows() === 'picture'" class="ui-lightbox__near">
            <Button :label="t('ui.zoomOut')" :disabled="!zoom.beyond.value" @click="back"><template #icon><Icon name="minus" /></template></Button>
            <Button :label="t('ui.zoomIn')" :disabled="!zoom.larger.value" @click="zoom.larger.value && zoom.to(zoom.larger.value)"><template #icon><Icon name="plus" /></template></Button>
          </div>
          <template v-if="items.length > 1">
            <Button class="ui-lightbox__step" data-way="back" :label="t('ui.previous')" :disabled="at <= 0" @click="go(-1)"><template #icon><Icon name="chevron-left" /></template></Button>
            <Button class="ui-lightbox__step" data-way="on" :label="t('ui.next')" :disabled="at >= items.length - 1" @click="go(1)"><template #icon><Icon name="chevron-right" /></template></Button>
          </template>
        </div>
        <aside v-if="details" class="ui-lightbox__aside" :aria-label="t('ui.details')"><slot name="aside" :item="item" /></aside>
      </div>

      <ol v-if="items.length > 1" ref="strip" class="ui-lightbox__strip" :aria-label="label">
        <li v-for="one in items" :key="one.id">
          <button type="button" class="ui-lightbox__small" :tabindex="one.id === item.id ? 0 : -1" :aria-current="one.id === item.id || undefined" :aria-label="one.name" @click="shown = one.id">
            <slot name="thumb" :item="one">
              <img v-if="one.thumb ?? one.src" :src="one.thumb ?? one.src" alt="" loading="lazy" decoding="async" draggable="false">
              <FileSheet v-else :name="one.name" :type="one.type" />
            </slot>
          </button>
        </li>
      </ol>
      <p class="ui-visually-hidden" role="status">{{ open ? `${item.name}, ${isPicture && state === 'failed' ? t(undrawable ? 'ui.noPreview' : 'ui.pictureNotLoaded') : position}` : '' }}</p>
    </template>
  </dialog>
</template>

<style scoped>
/* All of the screen, and dark in both themes: every token in it is read as in the dark one. It only fades; what travels is the picture. */
.ui-lightbox { --ui-modal-from: 0px; inline-size: 100%; block-size: 100dvh; max-inline-size: none; max-block-size: none; margin: 0; padding: 0; border: 0; color-scheme: dark; background: var(--ui-sunk); color: var(--ui-ink); font-size: var(--ui-text-sm); overflow: clip; outline: none; container-type: inline-size; flex-direction: column; }
.ui-lightbox[open] { display: flex; }
.ui-lightbox::backdrop { background: none; }

.ui-lightbox__bar { position: relative; z-index: 1; flex: none; display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; gap: var(--ui-space-3); padding: calc(var(--ui-space-2) + env(safe-area-inset-top)) var(--ui-space-3) var(--ui-space-2); }
.ui-lightbox__title { grid-column: 1; display: flex; align-items: baseline; gap: var(--ui-space-3); min-inline-size: 0; padding-inline-start: var(--ui-space-2); }
.ui-lightbox__name { font-size: var(--ui-text-md); font-weight: var(--ui-weight-semibold); }
.ui-lightbox__position { flex: none; color: var(--ui-muted); font-variant-numeric: tabular-nums; }
.ui-lightbox__zoom { grid-column: 2; display: flex; align-items: center; }
.ui-lightbox__scale { min-inline-size: 4.5rem; justify-content: center; font-variant-numeric: tabular-nums; }
.ui-lightbox__tools { grid-column: 3; display: flex; justify-content: flex-end; align-items: center; gap: var(--ui-space-1); }

.ui-lightbox__middle { flex: 1; min-block-size: 0; display: flex; }
.ui-lightbox__view { position: relative; flex: 1; min-inline-size: 0; }
/* A fitted picture leaves the steps at its sides free; a larger one takes it all. As a padding that came and went it jumped to and fro. */
.ui-lightbox__stage { position: absolute; inset: 0; display: grid; align-items: safe center; justify-items: safe center; scroll-padding: var(--ui-space-2) var(--ui-space-16); overflow: auto; overscroll-behavior: contain; touch-action: none; }
.ui-lightbox__stage[data-beyond] { cursor: grab; touch-action: pan-x pan-y; }
.ui-lightbox__stage[data-pulling] { cursor: grabbing; }
.ui-lightbox__stage[data-flying] { overflow: visible; }
.ui-lightbox__stage:focus-visible { outline: none; }
.ui-lightbox__stage[data-ring]:focus-visible { outline: 2px solid var(--ui-focus); outline-offset: -2px; }
/* Behind everything: a press on it closes. */
.ui-lightbox__ground { appearance: none; position: absolute; inset: 0; padding: 0; border: 0; background: none; cursor: inherit; }
.ui-lightbox__face, .ui-lightbox__own { position: relative; }
.ui-lightbox__picture { position: relative; display: block; flex: none; }
.ui-lightbox__picture:not([data-swiping]) { transition: translate var(--ui-duration-move) var(--ui-ease-out); }
.ui-lightbox__picture > img { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; object-fit: contain; user-select: none; -webkit-user-drag: none; }
.ui-lightbox__picture > .ui-lightbox__placeholder { object-fit: cover; }
.ui-lightbox__wait { position: absolute; inset: 0; display: grid; place-content: center; animation: ui-lightbox-in var(--ui-duration) var(--ui-loading-delay) both; }
.ui-lightbox__own { inline-size: 100%; block-size: 100%; }
.ui-lightbox__stage:has(> .ui-lightbox__own) { grid-template-rows: minmax(0, 1fr); padding-inline: var(--ui-space-16); touch-action: auto; }
/* The next one comes from its side; the first one out of its tile. */
.ui-lightbox__stage[data-turn] > :not(.ui-lightbox__ground) { animation: ui-lightbox-turn var(--ui-duration) var(--ui-ease-out); }
.ui-lightbox__stage[data-turn="back"] { --_side: -1; }
[dir="rtl"] .ui-lightbox__stage { --_side: -1; }
[dir="rtl"] .ui-lightbox__stage[data-turn="back"] { --_side: 1; }
@keyframes ui-lightbox-turn { from { opacity: 0; translate: calc(var(--_side, 1) * var(--ui-travel-lg)) 0; } }
@keyframes ui-lightbox-in { from { opacity: 0; } }

.ui-lightbox__near { display: none; position: absolute; z-index: 1; inset-block-end: var(--ui-space-3); inset-inline-end: var(--ui-space-3); gap: var(--ui-space-2); }

.ui-lightbox__step { position: absolute; inset-block-start: 50%; translate: 0 -50%; }
/* Beside a fitted picture the whole height at its side is the step: who just misses the button does not close everything. */
.ui-lightbox__stage:not([data-beyond]) ~ .ui-lightbox__step::before { content: ''; position: absolute; inset: -50dvh calc(-1 * var(--ui-space-3)); }
.ui-lightbox__step[data-way="back"] { inset-inline-start: var(--ui-space-3); }
.ui-lightbox__step[data-way="on"] { inset-inline-end: var(--ui-space-3); }

.ui-lightbox__aside { flex: none; inline-size: 20rem; overflow: auto; padding: var(--ui-space-4); border-inline-start: 1px solid var(--ui-border); background: var(--ui-surface); animation: ui-lightbox-in var(--ui-duration) var(--ui-ease-out); }

.ui-lightbox__strip { position: relative; z-index: 1; flex: none; display: flex; justify-content: safe center; gap: var(--ui-space-2); margin: 0; padding: var(--ui-space-3) var(--ui-space-4) calc(var(--ui-space-3) + env(safe-area-inset-bottom)); overflow-x: auto; list-style: none; scrollbar-width: none; }
.ui-lightbox__small { appearance: none; display: grid; place-items: start center; inline-size: 4rem; block-size: 3rem; padding: 0; border: 0; border-radius: var(--ui-radius-sm); background: var(--ui-surface); color: var(--ui-muted); overflow: clip; opacity: .55; cursor: pointer; transition: opacity var(--ui-duration-fast) var(--ui-ease-out); }
.ui-lightbox__small > :is(img, .ui-file-sheet) { inline-size: 100%; block-size: 100%; aspect-ratio: auto; object-fit: cover; }
.ui-lightbox__small[aria-current] { opacity: 1; outline: 2px solid var(--ui-ink); outline-offset: 2px; }
.ui-lightbox__small:focus-visible { opacity: 1; outline: 2px solid var(--ui-focus); outline-offset: 2px; }
@media (hover: hover) { .ui-lightbox__small:hover { opacity: 1; } }

/* A phone: a swipe and the strip do what the steps do, the two sizes lie on the picture, and what is known about it stands below. */
@container (max-width: 48rem) {
  .ui-lightbox__bar { grid-template-columns: minmax(0, 1fr) auto; }
  .ui-lightbox__zoom { display: none; }
  @media (min-height: 30.01rem) { .ui-lightbox__step { display: none; } }
  .ui-lightbox__near { display: flex; }
  .ui-lightbox__tools { grid-column: 2; }
  .ui-lightbox__title { flex-direction: column; gap: 0; }
  .ui-lightbox__middle { flex-direction: column; }
  .ui-lightbox__stage, .ui-lightbox__stage:has(> .ui-lightbox__own) { padding: 0; scroll-padding: 0; }
  .ui-lightbox__aside { inline-size: auto; max-block-size: 45%; border-inline-start: 0; border-block-start: 1px solid var(--ui-border); }
}
/* A phone on its side: the height is for the file, and the steps stand beside it in place of the strip. What still does not fit is scrolled. */
@media (max-height: 30rem) {
  .ui-lightbox__strip, .ui-lightbox__face :deep(.ui-file-face__sheet) { display: none; }
  .ui-lightbox__stage:has(> .ui-lightbox__face) { touch-action: pan-y; }
}
</style>
