<script lang="ts">
interface Member {
  readonly open: boolean
  shut: () => void
  /** Whether something in it matches this. */
  holds: (selector: string) => boolean
  /** Where it stands to another one: the answer of `compareDocumentPosition`. */
  to: (box: HTMLElement) => number
}
/** The open ones of a group are asked to close when another opens. */
const groups = new Map<string, Set<Member>>()

const refusal = '[aria-invalid="true"]'
</script>

<script setup lang="ts">
// Disclosure: a row that opens what belongs to it, on the native <details>. The browser shows and hides
// at once, and finds and links into what is closed; the script lets the height follow, in and out. So a
// closing one stays `open` for the browser until its content has folded up. At rest nothing of this is
// set, and what the browser opens by itself (a search in the page, a link to an anchor) is there at once.
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../Icon/Icon.vue'

const props = defineProps<{
  /** What is inside, not "More". */
  label?: string | undefined
  /** At the end of the row: what one would open it for ("30 days net", "2 set"). */
  hint?: string | undefined
  /** The label is a heading of this level. */
  level?: 2 | 3 | 4 | undefined
  /** A small line in a text or a form, as wide as its words, in place of a row. */
  quiet?: boolean | undefined
  /** Of those with the same name only one is open. */
  group?: string | undefined
}>()
const open = defineModel<boolean>('open', { default: false })
const slots = defineSlots<{
  /** `shown` is true from opening until it has folded up: `v-if="shown"` for what is expensive. */
  default?: (props: { shown: boolean }) => unknown
  label?: () => unknown
  hint?: () => unknown
}>()

const { t } = useI18n()
const box = ref<HTMLDetailsElement>()
const row = ref<HTMLElement>()
const fold = ref<HTMLElement>()
/** The browser's own state. */
const shown = ref(open.value)
/** Without height: only at the start of the way in and at the end of the way out. */
const folded = ref(false)
const moving = ref(false)
/** A field in it is refused: a closed one says so in its row. */
const refused = ref(false)
let turns = 0

watch(open, async (now) => {
  // Not the one it stands in: that would take it away with it.
  if (now) for (const other of groups.get(props.group ?? '') ?? []) if (other !== self && !(other.to(box.value!) & Node.DOCUMENT_POSITION_CONTAINED_BY)) other.shut()
  if (now === (shown.value && !folded.value)) return
  const mine = ++turns
  if (now && !moving.value) {
    shown.value = folded.value = true
    await nextTick()
    if (mine !== turns) return
    void fold.value?.offsetHeight // from here it grows
  }
  // What closes takes the focus out of it.
  if (!now && fold.value?.contains(document.activeElement)) row.value?.focus({ preventScroll: true })
  moving.value = true
  folded.value = !now
  const theirs = now && props.group ? stay() : undefined
  await nextTick()
  await Promise.allSettled((fold.value?.getAnimations?.() ?? []).map((motion) => motion.finished))
  if (mine !== turns) return
  moving.value = folded.value = false
  shown.value = now
  // At the end of the page there may be nothing left to scroll by.
  if (theirs && !theirs()) row.value?.scrollIntoView?.({ block: 'nearest' })
})

/**
 * The one above closes, and its height with it: the pressed row stays under the pointer. The browser holds what it saw
 * first, and that is what closes. The answer says whether the person has scrolled since: then the page is theirs.
 */
function stay(): () => boolean {
  const top = row.value!.getBoundingClientRect().top
  let page: Element | null = row.value!
  while (page && !(page.scrollHeight > page.clientHeight && /auto|scroll/.test(getComputedStyle(page).overflowY))) page = page.parentElement
  page ??= document.scrollingElement!
  const over = new AbortController()
  let scrolled = false
  const person = (): void => {
    scrolled = true
    over.abort()
  }
  for (const type of ['wheel', 'touchmove', 'keydown', 'pointerdown']) addEventListener(type, person, { capture: true, passive: true, signal: over.signal })
  const hold = (): void => {
    if (scrolled) return
    // At its end, or another one of the group was opened meanwhile, which holds its own row.
    if (!row.value || !moving.value || !open.value) return over.abort()
    page.scrollBy({ top: row.value.getBoundingClientRect().top - top, behavior: 'instant' })
    requestAnimationFrame(hold)
  }
  requestAnimationFrame(hold)
  return () => scrolled
}

/** Open at once, also out of the way it is just closing: a field in it takes the focus in the same moment. */
function reveal(): void {
  turns += 1
  moving.value = folded.value = false
  fold.value!.removeAttribute('inert')
  box.value!.open = shown.value = open.value = true
}

/** A field in it was refused, by a check or by the server: what is wrong has to be seen. Of a group the first one on the page is; the others wait, with the sign in their row. */
function refuse(by: string): void {
  if (!open.value && ![...groups.get(props.group ?? '') ?? []].some((other) => other !== self && other.open && other.holds(by) && other.to(box.value!) & Node.DOCUMENT_POSITION_FOLLOWING)) reveal()
}
let watcher: MutationObserver | undefined
onMounted(() => {
  const look = (): void => { refused.value = self.holds(refusal) }
  watcher = new MutationObserver((changes) => {
    look()
    if (changes.some(({ target }) => (target as Element).matches(refusal))) refuse(refusal)
  })
  watcher.observe(fold.value!, { subtree: true, childList: true, attributeFilter: ['aria-invalid'] })
  look()
})
onBeforeUnmount(() => watcher?.disconnect())

/** The browser opened or closed it. */
function follow(event: Event): void {
  const native = (event.target as HTMLDetailsElement).open
  if (native === shown.value) return
  shown.value = open.value = native
}

const self: Member = { get open() { return open.value }, shut() { open.value = false }, holds: (selector) => fold.value?.querySelector(selector) != null, to: (other) => box.value?.compareDocumentPosition(other) ?? 0 }
watch(() => props.group, (name, _, leave) => {
  if (!name) return
  const group = groups.get(name) ?? new Set()
  // Two that start open: the first one stays.
  if (open.value && [...group].some((other) => other.open)) open.value = shown.value = false
  groups.set(name, group.add(self))
  leave(() => group.delete(self) && group.size === 0 && groups.delete(name))
}, { immediate: true })
</script>

<template>
  <details ref="box" class="ui-disclosure" :open="shown" :data-open="open || undefined" :data-quiet="quiet || undefined" @toggle="follow">
    <!-- A second press soon after the first would mark a word of the label. -->
    <summary ref="row" class="ui-disclosure__row" @mousedown="$event.detail > 1 && $event.preventDefault()" @click.prevent="open = !open">
      <Icon name="chevron-right" class="ui-disclosure__chevron" />
      <component :is="level ? `h${level}` : 'span'" class="ui-disclosure__label"><slot name="label">{{ label }}</slot><Icon v-if="refused && !open" name="circle-exclamation-point" size="sm" class="ui-disclosure__refused" :label="t('ui.toCorrect')" /></component>
      <span v-if="hint || slots.hint" class="ui-disclosure__hint"><slot name="hint">{{ hint }}</slot></span>
    </summary>
    <!-- On its way out nothing in it can be reached any more. At rest it is not inert: a search in the page finds it. -->
    <div ref="fold" class="ui-disclosure__fold" :data-folded="folded || undefined" :data-moving="moving || undefined" :inert="(moving && !open) || undefined" @invalid.capture="refuse(':invalid')" @beforematch="open || reveal()">
      <div class="ui-disclosure__clip"><div class="ui-disclosure__content"><slot :shown="shown" /></div></div>
    </div>
  </details>
</template>

<style scoped>
/* The sign fills the middle of its box: a quarter of the box less stands it on the edge of the text. */
.ui-disclosure { --_mark: calc(0.75 * var(--ui-icon-md) + var(--ui-space-2)); min-width: 0; }
.ui-disclosure:not([data-quiet]) + .ui-disclosure:not([data-quiet]) { border-block-start: var(--ui-border-width) solid var(--ui-divider); }

/* The ground under the pointer reaches past the words, the words stand on the edge of the text. */
.ui-disclosure__row {
  --_y: calc((var(--ui-control-h) - 1lh) / 2);
  position: relative;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 0 var(--ui-space-4);
  margin-inline: calc(-1 * var(--ui-space-2));
  padding: var(--_y) var(--ui-space-2);
  padding-inline-start: calc(var(--ui-space-2) + var(--_mark));
  border-radius: var(--ui-radius-control);
  overflow-wrap: anywhere;
  list-style: none;
  cursor: pointer;
  transition: background-color var(--ui-duration-fast) var(--ui-ease), color var(--ui-duration-fast) var(--ui-ease);
}
.ui-disclosure__row::-webkit-details-marker { display: none; }
.ui-disclosure__label { min-width: 0; font-family: inherit; font-size: inherit; font-weight: var(--ui-weight-medium); line-height: inherit; letter-spacing: inherit; text-wrap: pretty; }
.ui-disclosure__refused { display: inline-block; margin-inline-start: var(--ui-space-2); color: var(--ui-danger); vertical-align: calc((0.7em - var(--ui-icon-sm)) / 2); }
.ui-disclosure__hint { min-width: 0; color: var(--ui-muted); font-size: var(--ui-text-sm); }

/* In the middle of the first line. */
.ui-disclosure__chevron { --_quarter: 90deg; position: absolute; inset-block-start: calc(var(--_y) + (1lh - var(--ui-icon-md)) / 2); inset-inline-start: calc(var(--ui-space-2) - 0.25 * var(--ui-icon-md)); color: var(--ui-muted); transition: rotate var(--ui-duration-move) var(--ui-ease); }
[dir="rtl"] .ui-disclosure__chevron { --_quarter: -90deg; scale: -1 1; }
.ui-disclosure[data-open] > .ui-disclosure__row > .ui-disclosure__chevron { rotate: var(--_quarter); }

.ui-disclosure[data-quiet] > .ui-disclosure__row { --_y: calc((var(--ui-control-h-sm) - 1lh) / 2); width: fit-content; max-width: calc(100% + 2 * var(--ui-space-2)); justify-content: flex-start; column-gap: var(--ui-space-2); color: var(--ui-ink-2); font-size: var(--ui-text-sm); }

@media (hover: hover) {
  .ui-disclosure__row:hover { background: var(--ui-surface-2); color: var(--ui-ink); }
}
.ui-disclosure__row:active { background: var(--ui-surface-3); transition: none; }
/* Inside: outside it would lie over the row above and the content below. */
.ui-disclosure__row:focus-visible { outline-offset: -2px; }

/* ---- the way: the grid row grows with what is in it, whatever that is ---- */
.ui-disclosure__fold { display: grid; grid-template-rows: 1fr; }
.ui-disclosure__fold[data-folded] { grid-template-rows: 0fr; opacity: 0; }
.ui-disclosure__fold[data-moving] { transition: grid-template-rows var(--ui-duration-move) var(--ui-ease), opacity var(--ui-duration) var(--ui-ease); }
.ui-disclosure__clip { min-width: 0; min-height: 0; }
/* At rest nothing is cut: not a focus ring, not what hangs out of a field. */
.ui-disclosure__fold:is([data-folded], [data-moving]) > .ui-disclosure__clip { overflow: clip; }
.ui-disclosure__content { padding-block: var(--ui-space-1) var(--ui-space-5); padding-inline-start: var(--_mark); }
.ui-disclosure[data-quiet] > .ui-disclosure__fold > .ui-disclosure__clip > .ui-disclosure__content { padding-block: var(--ui-space-2) var(--ui-space-1); padding-inline-start: 0; }
</style>
