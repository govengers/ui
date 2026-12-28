<script setup lang="ts">
// CitationText: a text with numbers in brackets, `[2]`, whose sources are known: each number becomes a
// button that opens the passage. The text comes through the slot from any renderer and may still grow.
// Under it, on request, all sources in a list that opens.
import { getCurrentInstance, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../Icon/Icon.vue'
import { controlsIn } from '../focus'
import { follow } from '../place'
import CitationCard from './CitationCard.vue'
import { markCitations, type CitationSource } from './citations'

const props = defineProps<{
  /** In the order of their numbers, from 1. */
  sources: readonly CitationSource[]
  /** "3 sources" under the text, which opens the list. */
  list?: boolean | undefined
}>()
const emit = defineEmits<{
  /** Open it: on the card or in the list. A source with an `href` opens there by itself, too. */
  open: [source: CitationSource, n: number]
}>()
const { t } = useI18n()
/** Without an address and without anybody who listens there is nowhere to go. */
const instance = getCurrentInstance()
const canOpen = (): boolean => instance?.vnode.props?.['onOpen'] !== undefined

const text = ref<HTMLElement | null>(null)
const panel = ref<HTMLElement | null>(null)
const shown = ref<number>()
/** What the card hangs on: a number in the text, or a line of the list. */
let mark: HTMLElement | null = null
let leave = () => {}
/** The number under the hand, by its place: the text is drawn anew while somebody reads it. */
let held: { n: string; nth: number } | undefined
const same = (n: string): HTMLElement[] => [...text.value?.querySelectorAll<HTMLElement>(`[data-source="${n}"]`) ?? []]
const placeOf = (one: HTMLElement): { n: string; nth: number } => ({ n: one.dataset['source']!, nth: same(one.dataset['source']!).indexOf(one) })
let at: { n: string; nth: number } | undefined

function draw(): void {
  if (text.value) markCitations(text.value, props.sources, (n, source) => t('ui.source', { n, title: source.title }))
  // The text was drawn anew under an open card: it hangs on the number in the same place, and the focus is there, too.
  if (mark && !mark.isConnected && at) {
    mark = same(at.n)[at.nth] ?? null
    if (isOpen()) mark?.setAttribute('aria-expanded', 'true')
  }
  if (isOpen() && !props.sources[shown.value! - 1]) panel.value?.hidePopover()
  if (held && document.activeElement === document.body) same(held.n)[held.nth]?.focus({ preventScroll: true })
}
// The renderer inside draws by itself; this runs before the browser paints.
const observer = typeof MutationObserver === 'undefined' ? undefined : new MutationObserver(draw)
onMounted(() => {
  draw()
  if (text.value) observer?.observe(text.value, { childList: true, characterData: true, subtree: true })
})
// Also one that is added to the same list while the answer is written, or gets another name.
watch(() => props.sources.map(({ title }) => title), draw, { flush: 'post' })
onBeforeUnmount(() => {
  observer?.disconnect()
  leave()
})

const isOpen = (): boolean => panel.value?.matches(':popover-open') ?? false
/** The press that lets the browser close the card must not open it again. */
let closing: HTMLElement | null = null
/** Only what this text made: a Citation of its own inside it has a card of its own. */
const markOf = (target: EventTarget | null): HTMLElement | null => (target instanceof Element ? target.closest<HTMLElement>(':is(.ui-citation-mark, .ui-citation-text__source)[data-source]') : null)
function onFocusin(event: FocusEvent): void {
  const one = markOf(event.target)
  held = one ? placeOf(one) : undefined
}
/** One that is taken off the page with its text keeps its claim; whether it was is known a moment later. */
function onFocusout(event: FocusEvent): void {
  const { target } = event
  queueMicrotask(() => { if ((target as Node).isConnected && document.activeElement !== target && !markOf(document.activeElement)) held = undefined })
}
/** Opened with the pointer the card has no focus: whoever goes on with the Tab key would find it over the next link. */
function onLeave({ relatedTarget }: FocusEvent): void {
  if (relatedTarget instanceof Node && isOpen() && !panel.value?.contains(relatedTarget) && markOf(relatedTarget) !== mark) panel.value?.hidePopover()
}
let escaped = false
function onPress(event: PointerEvent): void {
  escaped = false
  closing = isOpen() ? mark : null
  if (markOf(event.target) !== closing) closing = null
}
async function onClick(event: MouseEvent): Promise<void> {
  const target = markOf(event.target)
  if (!target || !panel.value) return
  if (isOpen()) panel.value.hidePopover()
  if (target === closing) return void (closing = null)
  mark?.removeAttribute('aria-expanded')
  mark = target
  at = text.value?.contains(target) ? placeOf(target) : undefined
  shown.value = Number(target.dataset['source'])
  await nextTick()
  panel.value.showPopover()
  target.setAttribute('aria-expanded', 'true')
  leave()
  leave = follow(() => mark, panel.value, () => ({ align: at ? 'center' : 'start', gap: at ? 6 : 2 }), () => panel.value?.hidePopover())
  // By keyboard the card is the next thing to read; Escape goes back to the number.
  if (event.detail === 0) panel.value.focus()
}
function onToggle(event: Event): void {
  // Closed and opened at the next number in one press: it is told once, late.
  if ((event as ToggleEvent).newState === 'open' || isOpen()) return
  leave()
  mark?.removeAttribute('aria-expanded')
  // The browser knows the number that was pressed, which the text may have replaced since.
  const active = document.activeElement
  if (escaped && (active === null || active === document.body || panel.value?.contains(active))) mark?.focus({ preventScroll: true })
}
/** The card stands at the end of the page's order: Tab leaves it to where the number stands, so the way through the text goes on. */
function onTab(event: KeyboardEvent): void {
  const stops = controlsIn(panel.value!).filter((control) => control !== panel.value)
  if (document.activeElement !== (event.shiftKey ? stops[0] : stops.at(-1)) && document.activeElement !== panel.value) return
  if (!event.shiftKey && document.activeElement === panel.value && stops.length > 0) return
  panel.value!.hidePopover()
  mark?.focus()
  if (event.shiftKey) event.preventDefault()
}
/** A source with a passage shows it, as its number does; one without leads there at once. */
const wayTo = (source: CitationSource): 'card' | 'a' | 'button' | 'div' => (source.quote ? 'card' : source.gone ? 'div' : source.href ? 'a' : canOpen() ? 'button' : 'div')
function open(n: number): void {
  if (isOpen()) panel.value?.hidePopover()
  emit('open', props.sources[n - 1]!, n)
}
</script>

<template>
  <div class="ui-citation-text" @pointerdown="onPress" @keydown="escaped = $event.key === 'Escape'" @click="onClick" @focusout="onLeave">
    <div ref="text" @focusin="onFocusin" @focusout="onFocusout"><slot /></div>
    <details v-if="list && sources.length > 0" class="ui-citation-text__sources" data-citations="off" data-unspoken>
      <summary>{{ t('ui.sources', { n: sources.length }, sources.length) }}<Icon name="chevron-right" size="sm" /></summary>
      <ol role="list">
        <li v-for="(source, index) in sources" :key="index">
          <component
            :is="wayTo(source) === 'card' ? 'button' : wayTo(source)" :type="['card', 'button'].includes(wayTo(source)) ? 'button' : undefined" :href="wayTo(source) === 'a' ? source.href : undefined" class="ui-citation-text__source"
            :data-source="wayTo(source) === 'card' ? index + 1 : undefined" :aria-haspopup="wayTo(source) === 'card' ? 'dialog' : undefined" v-on="['a', 'button'].includes(wayTo(source)) ? { click: () => open(index + 1) } : {}"
          >
            <span class="ui-citation-text__n">{{ index + 1 }}</span><span class="ui-citation-text__title">{{ source.title }}</span><span v-if="source.place" class="ui-citation-text__place">{{ source.place }}</span><span v-if="source.gone" class="ui-citation-text__place">{{ t('ui.sourceMissing') }}</span>
          </component>
        </li>
      </ol>
    </details>
    <div ref="panel" popover role="dialog" tabindex="-1" class="ui-citation-text__card ui-panel" :aria-label="shown ? sources[shown - 1]?.title : undefined" @toggle="onToggle" @keydown.tab="onTab">
      <CitationCard v-if="shown && sources[shown - 1]" :key="shown" :source="sources[shown - 1]!" :can-open="canOpen()" @open="open(shown)" />
    </div>
  </div>
</template>

<style src="./mark.css"></style>
<style scoped>
.ui-citation-text__card { inset: auto; margin: 0; padding: 0; overflow: auto; border: var(--ui-border-width) solid var(--ui-raised-line); border-radius: var(--ui-radius-card); background: var(--ui-raised); color: var(--ui-ink); box-shadow: var(--ui-shadow-md); }
.ui-citation-text__sources { margin-block-start: var(--ui-space-2); font-size: var(--ui-text-sm); }
.ui-citation-text__sources > summary { display: flex; align-items: center; gap: var(--ui-space-1); width: fit-content; min-height: 1.5rem; border-radius: var(--ui-radius-sm); color: var(--ui-muted); cursor: pointer; list-style: none; }
.ui-citation-text__sources > summary::-webkit-details-marker { display: none; }
.ui-citation-text__sources > summary > .ui-icon { transition: rotate var(--ui-duration-move) var(--ui-ease); }
.ui-citation-text__sources[open] > summary > .ui-icon { rotate: 90deg; }
.ui-citation-text__sources > ol { margin: var(--ui-space-1) 0 0; padding: 0; list-style: none; }
.ui-citation-text__sources[open] > ol { animation: ui-citation-list var(--ui-duration) var(--ui-ease-out) backwards; }
@keyframes ui-citation-list { from { opacity: 0; translate: 0 calc(-1 * var(--ui-travel-sm)); } }
.ui-citation-text__source { display: grid; grid-template-columns: 1.5rem minmax(0, 1fr); column-gap: var(--ui-space-1); width: 100%; padding: var(--ui-space-1) var(--ui-space-2) var(--ui-space-1) 0; border: 0; border-radius: var(--ui-radius-sm); background: none; color: var(--ui-ink); text-align: start; text-decoration: none; }
.ui-citation-text__n { color: var(--ui-muted); text-align: center; }
.ui-citation-text__title { overflow-wrap: anywhere; }
.ui-citation-text__place { grid-column: 2; color: var(--ui-muted); font-size: var(--ui-text-xs); overflow-wrap: anywhere; }
@media (hover: hover) {
  .ui-citation-text__sources > summary:hover { color: var(--ui-ink); }
  .ui-citation-text__source:is(a, button):hover { background: var(--ui-surface-2); }
}
@media (pointer: coarse) {
  .ui-citation-text__sources > summary, .ui-citation-text__source { min-height: var(--ui-touch-min); align-content: center; }
}
</style>
