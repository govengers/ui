<script setup lang="ts">
// Button: the one button (D22). Variants and sizes are attributes (D41). Renders a RouterLink
// with `to`, an anchor with `href`, else a <button>. `data-action` passes through to the root.
// Only the attributes of the chosen form are bound: an `href: undefined` fallthrough would
// override RouterLink's own href and leave the link without one. A loading Button keeps its
// focus and swallows clicks, and so does one disabled while it holds the focus, until the focus
// leaves (D91), and one that says why it is disabled, also when it is pressed; an icon-only Button shows
// its `label` through Tooltip, with the keys. A toggle is a Button with `aria-pressed`, the attribute itself.
import { computed, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import Icon from '../Icon/Icon.vue'
import Kbd from '../Kbd/Kbd.vue'
import { ariaKeys, worksNow, type Keys } from '../shortcuts'
import Tooltip from '../Tooltip/Tooltip.vue'

const props = withDefaults(defineProps<{
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'danger-quiet' | undefined
  size?: 'sm' | 'md' | 'lg' | undefined
  type?: 'button' | 'submit' | 'reset' | undefined
  disabled?: boolean | undefined
  /** Why it is disabled, in a sentence: the Button stays reachable and says it. */
  reason?: string | undefined
  loading?: boolean | undefined
  /** It went through: a tick in place of the content, for as long as this is true (`done` of `useSubmit`, 1.5 s). */
  done?: boolean | undefined
  block?: boolean | undefined
  /** Accessible name for an icon-only button (no default slot), shown as its tooltip. */
  label?: string | undefined
  /** The shortcut that does the same: behind the words, or in the tooltip of an icon. `useShortcuts` listens to it. */
  keys?: Keys | undefined
  to?: RouteLocationRaw | undefined
  href?: string | undefined
  /** A line of the page about it (`aria-describedby`): the reason stands behind it, not in its place. */
  ariaDescribedby?: string | undefined
}>(), { variant: 'secondary', size: 'md', type: 'button' })

const { t } = useI18n()
const why = useId()
const how = useId()
const tag = computed(() => (props.to ? RouterLink : props.href ? 'a' : 'button'))
const state = computed(() => (props.loading ? 'loading' : props.done ? 'done' : undefined))
/** Pressed again while the tick stands there: the ring follows it at once, the words are not there to wait with. */
const again = ref(false)
watch(state, (now, before) => { again.value = now === 'loading' && before === 'done' }, { flush: 'sync' })
const refused = computed(() => (props.disabled && !props.loading ? props.reason : undefined))
/** Two keys after each other, which `aria-keyshortcuts` cannot say. Beside words the Kbd is read; an icon alone is described by them. */
const pair = computed(() => props.label !== undefined && props.keys !== undefined && !ariaKeys(props.keys) && worksNow(props.keys))
const described = computed(() => [props.ariaDescribedby, refused.value ? why : pair.value && how].filter(Boolean).join(' ') || undefined)
const root = ref<unknown>(null)
/**
 * Disabled while it held the focus (a load that ends with `disabled` set, a reason that goes): native disabled would drop
 * the focus to the page, so it stays aria-disabled and guarded until the focus leaves. Sync: the
 * focus is read before the render that would disable it.
 */
const held = ref(false)
watch(() => props.disabled && !props.loading && !props.reason, (off) => {
  held.value = off && root.value instanceof HTMLButtonElement && root.value === document.activeElement
}, { flush: 'sync' })
/** Native disabled drops the focus to the page and can say nothing: only for `disabled` on a <button> that does not hold it and has no reason to give, and loading wins. */
const native = computed(() => tag.value === 'button' && props.disabled && !props.loading && !props.reason && !held.value)
/** Loading in every form, a disabled link, which cannot be disabled natively, one with a reason and a held button: aria-disabled and the guard. */
const inert = computed(() => props.loading || (props.disabled && !native.value))

/** The focus left. A blur while it is still the document's focus is the window losing focus: the hold stays. */
function release(event: FocusEvent): void {
  if (event.target !== document.activeElement) held.value = false
}

/**
 * Swallows the click while loading or disabled. A form's implicit submit (Enter in a field) is a
 * click on its submit button, so it stops that too; a middle click on a link is an auxclick. It
 * reads the props, not `inert`: a blur ends the hold one render before `disabled` reaches the DOM.
 */
function guard(event: MouseEvent): void {
  if (!props.loading && !props.disabled) return
  event.preventDefault()
  event.stopImmediatePropagation()
}
/** A held Enter presses once: what a press opens or puts in its place has the focus then, and would be pressed next. */
function once(event: KeyboardEvent): void {
  if (event.repeat) event.preventDefault()
}
</script>

<template>
  <component
    :is="tag"
    ref="root"
    class="ui-button"
    :data-variant="variant"
    :data-size="size"
    :data-block="block || undefined"
    :data-icon-only="!$slots.default || undefined"
    :data-state="state"
    v-bind="tag === 'button' ? { type } : tag === 'a' ? { href } : { to }"
    :disabled="native || undefined"
    :aria-disabled="inert ? 'true' : undefined"
    :aria-busy="loading || undefined"
    :aria-label="label"
    :aria-describedby="described"
    :aria-keyshortcuts="keys && worksNow(keys) ? ariaKeys(keys) : undefined"
    @click.capture="guard"
    @auxclick.capture="guard"
    @keydown.enter="once"
    @blur="release"
  >
    <slot name="icon" />
    <span v-if="$slots.default" class="ui-button__label"><slot /></span>
    <slot name="trailing" />
    <Kbd v-if="keys && $slots.default" :keys="keys" hint />
    <Transition name="ui-swap">
      <span v-if="state" :key="state" class="ui-button__mark" :data-mark="state" :data-again="again || undefined">
        <Icon v-if="state === 'done'" name="check" :label="t('ui.done')" />
        <template v-else><Icon name="loader-circle" busy class="ui-button__turning" /><Icon name="ellipsis" class="ui-button__still" /></template>
      </span>
    </Transition>
    <span v-if="refused" :id="why" hidden>{{ refused }}</span>
    <span v-else-if="pair" :id="how" hidden><Kbd :keys="keys!" /></span>
    <Tooltip v-if="refused ?? (label && !$slots.default)" :text="refused ?? label!" kind="label" :keys="refused ? undefined : keys" :press="refused ? 'show' : 'hide'" />
  </component>
</template>

<style scoped>
/* The mark lies over the content. Without weight, so that a class of the page can place the Button. */
:where(.ui-button) { position: relative; }
.ui-button {
  --_h: var(--ui-control-h);
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  gap: var(--ui-space-2);
  min-height: var(--_h);
  min-width: var(--_h);
  padding: 0 calc(var(--_h) * 0.4);
  border: var(--ui-border-width) solid transparent;
  border-radius: var(--ui-radius-button);
  font-family: var(--ui-font-control);
  font-weight: var(--ui-weight-control);
  font-size: var(--ui-text-control);
  line-height: var(--ui-leading-tight);
  text-decoration: none;
  white-space: nowrap;
  transition: background-color var(--ui-duration-fast) var(--ui-ease), border-color var(--ui-duration-fast) var(--ui-ease), color var(--ui-duration-fast) var(--ui-ease);
}
.ui-button[data-size="sm"] { --_h: var(--ui-control-h-sm); gap: calc(var(--ui-space-1) * 1.5); padding-inline: var(--ui-space-3); font-size: var(--ui-text-control-sm); }
.ui-button[data-size="lg"] { --_h: var(--ui-control-h-lg); font-size: max(var(--ui-text-md), var(--ui-text-control)); }
.ui-button[data-icon-only] { padding: 0; }
/* A short word in a small Button that is as high as a finger stood in a circle or a square, as an icon does. */
.ui-button:where(:has(> .ui-button__label)) { min-width: calc(var(--_h) * 1.3); }
/* Its words are never cut, unless a class of the page makes it narrower than they are. */
.ui-button__label { min-width: 0; overflow: clip; text-overflow: ellipsis; }
/* The full width of its place, and more than one line where that is still too little (a phone, German). */
.ui-button[data-block] { display: flex; flex-shrink: 1; width: 100%; padding-block: calc(var(--_h) * 0.18); white-space: normal; }
/* A word longer than the place breaks: cut, one could not read what one presses. */
.ui-button[data-block] .ui-button__label { overflow-wrap: anywhere; text-wrap: balance; }
/* An icon beside the words is as high as they are; alone it has the middle size, in a small Button the small one. */
.ui-button:is([data-size="sm"], :has(> .ui-button__label)):not([data-size="lg"]) { --ui-icon-md: var(--ui-icon-sm); }

/* A plain Badge in it (a number) is written in its ink where the ground is not the page's, and lays no tint over that ground:
   at night it made it paler than its white words bear. */
.ui-button[data-variant="primary"] { --ui-badge-neutral-ink: var(--ui-on-primary); --ui-badge-tint: 0%; background: var(--ui-primary); color: var(--ui-on-primary); }
.ui-button[data-variant="secondary"] { background: var(--ui-button-ground); color: var(--ui-ink); border-color: var(--ui-button-line); }
/* A surrounding that changes the ground (AppShell's top bar) sets the ghost ink at rest (D102). */
.ui-button[data-variant="ghost"] { background: transparent; color: var(--ui-button-ghost-ink, var(--ui-ink-2)); }
/* Its words may have a colour of their own, touched too: nothing else says that they can be pressed. */
.ui-button[data-variant="ghost"]:not([data-icon-only]) { --_touched: var(--ui-button-word-hover); color: var(--ui-button-ghost-ink, var(--ui-button-word)); }
.ui-button[data-variant="danger"] { background: var(--ui-danger-fill); color: var(--ui-on-danger-fill); }
.ui-button[data-variant="danger-quiet"] { background: var(--ui-button-ground); color: var(--ui-danger); border-color: var(--ui-button-line); }
/* A toggle that is on: the ground of the one that is on, and an edge of the same hue. */
.ui-button[aria-pressed="true"]:not([data-variant="primary"]) { --ui-badge-neutral-ink: var(--ui-on-current); background: var(--ui-current); color: var(--ui-on-current); border-color: var(--ui-button-on-line); }
/* Its menu or panel stands open: held down, so that in a list of equal rows one sees whose menu it is. */
.ui-button:is([data-variant="secondary"], [data-variant="ghost"])[aria-haspopup][aria-expanded="true"] { background: var(--ui-button-press); color: var(--_touched, var(--ui-ink)); }
@media (forced-colors: active) {
  /* The one that is meant stays filled in a contrast theme: drawn like the others, Delete and Cancel would look the same. */
  .ui-button:is([data-variant="primary"], [data-variant="danger"]):is([data-state], :not(:disabled, [aria-disabled])) {
    --ui-primary: ButtonText; --ui-primary-hover: ButtonText; --ui-primary-active: ButtonText; --ui-on-primary: ButtonFace;
    --ui-danger-fill: ButtonText; --ui-danger-fill-hover: ButtonText; --ui-danger-fill-active: ButtonText; --ui-on-danger-fill: ButtonFace;
    --ui-focus: Highlight;
    forced-color-adjust: none;
  }
  .ui-button[aria-haspopup][aria-expanded="true"] { border-color: Highlight; }
  /* As the colours of what is on, so that the pointer and a number in it follow. */
  .ui-button[aria-pressed="true"]:not([data-variant="primary"]) { --ui-current: Highlight; --ui-on-current: HighlightText; --ui-button-on-line: Highlight; --ui-focus: ButtonText; forced-color-adjust: none; }
}
@media (hover: hover) {
  .ui-button[data-variant="primary"]:hover:not(:disabled, [aria-disabled]) { background: var(--ui-primary-hover); }
  .ui-button:is([data-variant="secondary"], [data-variant="ghost"]):hover:not(:disabled, [aria-disabled], [aria-pressed="true"]):not(:where([aria-haspopup][aria-expanded="true"])) { background: var(--ui-button-hover); color: var(--_touched, var(--ui-ink)); }
  .ui-button[aria-pressed="true"]:not([data-variant="primary"]):hover:not(:disabled, [aria-disabled]) { background: color-mix(in srgb, var(--ui-current) 90%, var(--ui-on-current)); }
  .ui-button[data-variant="danger"]:hover:not(:disabled, [aria-disabled]) { background: var(--ui-danger-fill-hover); }
  .ui-button[data-variant="danger-quiet"]:hover:not(:disabled, [aria-disabled]) { background: var(--ui-danger-soft); color: var(--ui-on-danger-soft); }
}
/* Pressed (D104): one colour step past hover in the first frame, without the fade, and the words go
   down by a pixel; the box under the finger keeps its place. Secondary and ghost set the ink too: a
   ghost Button on a ground that sets its ink at rest (the top bar, D102) gets no hover rule before a
   press on a touch screen. Same specificity as hover, so these win by order. */
.ui-button:active:not(:disabled, [aria-disabled]) { transition: none; }
.ui-button[data-variant="primary"]:active:not(:disabled, [aria-disabled]) { background: var(--ui-primary-active); }
.ui-button:is([data-variant="secondary"], [data-variant="ghost"]):active:not(:disabled, [aria-disabled]) { background: var(--ui-button-press); color: var(--_touched, var(--ui-ink)); }
.ui-button[aria-pressed="true"]:not([data-variant="primary"]):active:not(:disabled, [aria-disabled]) { background: color-mix(in srgb, var(--ui-current) 80%, var(--ui-on-current)); color: var(--ui-on-current); }
.ui-button[data-variant="danger"]:active:not(:disabled, [aria-disabled]) { background: var(--ui-danger-fill-active); }
.ui-button[data-variant="danger-quiet"]:active:not(:disabled, [aria-disabled]) { background: var(--ui-danger-soft); color: var(--ui-on-danger-soft); border-color: var(--ui-danger); }

/* A look whose Buttons have a line like the ring fills the room between the two. Light, so that one with a shadow keeps it. */
:where(.ui-button:focus-visible) { box-shadow: var(--ui-focus-band); }

.ui-button:is(:disabled, [aria-disabled]):not([data-state]) { cursor: not-allowed; opacity: var(--ui-disabled-opacity); }
/* A held Button, one with a reason and a focused disabled link have the focus: the ring is never
   dimmed (WCAG 2.2 SC 2.4.7, 3:1 by SC 1.4.11). The dimming moves from the element to its fill, border
   and content, to the look the element's opacity gives: a fill at the disabled opacity over the page
   is that look; the content of a filled Button is the page's colour (on-accent, on-danger-fill), so
   it already reads so over that fill and stays; the content of the others, which sit on the page, dims. */
.ui-button[aria-disabled]:focus-visible:not([data-state]) { opacity: 1; }
.ui-button[aria-disabled]:focus-visible:not([data-state], [data-variant="primary"], [data-variant="danger"]) > :deep(:not(.ui-tooltip)) { opacity: var(--ui-disabled-opacity); }
.ui-button[data-variant="primary"][aria-disabled]:focus-visible:not([data-state]) { background: color-mix(in srgb, var(--ui-primary) calc(var(--ui-disabled-opacity) * 100%), transparent); }
.ui-button:is([data-variant="secondary"], [data-variant="danger-quiet"])[aria-disabled]:focus-visible:not([data-state], [aria-pressed="true"]) { background: color-mix(in srgb, var(--ui-button-ground) calc(var(--ui-disabled-opacity) * 100%), transparent); border-color: color-mix(in srgb, var(--ui-button-line) calc(var(--ui-disabled-opacity) * 100%), transparent); }
.ui-button[data-variant="danger"][aria-disabled]:focus-visible:not([data-state]) { background: color-mix(in srgb, var(--ui-danger-fill) calc(var(--ui-disabled-opacity) * 100%), transparent); }
/* A contrast theme has a colour for what is off. The browser gives it to native disabled only, and half of it is no contrast. */
@media (forced-colors: active) {
  .ui-button:is(:disabled, [aria-disabled]):not([data-state]) { --ui-disabled-opacity: 1; color: GrayText; border-color: GrayText; }
}

/* Loading and done (D91): the content keeps its place and stays the accessible name, so the width
   never changes. After --ui-loading-delay the turning mark fades in and the content out, so a fast
   answer shows nothing of it; the tick comes at once. Opacity, not a transparent colour: forced
   colours (Windows contrast themes) override colours and would paint the label under the mark. Never
   visibility or display on the content. */
.ui-button > :deep(:not(.ui-button__mark, .ui-tooltip)) { transition: opacity var(--ui-duration-fast) var(--ui-ease-out), translate var(--ui-duration-fast) var(--ui-ease-out); }
.ui-button:active:not(:disabled, [aria-disabled]) > :deep(:not(.ui-button__mark, .ui-tooltip)) { translate: 0 calc(var(--ui-moves) * 1px); transition: none; }
.ui-button[data-state] > :deep(:not(.ui-button__mark, .ui-tooltip)) { opacity: 0; }
.ui-button[data-state="loading"] { cursor: progress; }
.ui-button[data-state="loading"] > :deep(:not(.ui-button__mark, .ui-tooltip)) { transition-delay: var(--ui-loading-delay), 0s; }
.ui-button__mark[data-mark="loading"]:not([data-again]).ui-swap-enter-active { transition-delay: var(--ui-loading-delay); }
/* Back at rest it fades as the words come back, from the same frame on: .ui-swap begins one frame later, and the mark would lie dark over them. */
.ui-button:not([data-state]) > .ui-button__mark { opacity: 0; transition: opacity var(--ui-duration-fast) var(--ui-ease-out); }
.ui-button__mark { position: absolute; inset: 0; display: grid; place-items: center; }
.ui-button__mark > * { grid-area: 1 / 1; }
.ui-button:not([data-variant="primary"], [data-variant="danger"], [aria-pressed="true"]) > .ui-button__mark[data-mark="done"] { color: var(--ui-success-ink); }
/* Where nothing moves, a ring that stands still looks broken: three dots say the same. */
.ui-button__turning { opacity: var(--ui-moves); }
.ui-button__still { opacity: calc(1 - var(--ui-moves)); }
</style>
