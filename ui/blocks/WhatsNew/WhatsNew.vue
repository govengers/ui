<script setup lang="ts">
// WhatsNew: after an update, once, in the lower corner: what the person can do now, and one Button that
// leads there. It takes no focus and covers no work; the rest is behind "All changes", and `open` brings
// it back from a menu. changelog.ts decides whether there is something to say.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, type RouteLocationRaw } from 'vue-router'
import Button from '../../Button/Button.vue'
import Dialog from '../../Dialog/Dialog.vue'
import Icon from '../../Icon/Icon.vue'
import { compareVersions, decideWhatsNew, mergedGroups, versionLine, type ChangeGroup, type ReleaseLine } from '../../releases'
import { rememberFocus } from '../../focus'
import { formatDate } from '../../format'
import { topModal } from '../../modal'
import { dayOfLine, defaultStorageKey, hasFeatures, linesOf, linesSince, readSeen as readLocal, writeSeen as writeLocal } from './whatsNew'
import WhatsNewItem from './WhatsNewItem.vue'

type Maybe<T> = T | Promise<T>

const props = withDefaults(defineProps<{
  /** The running build's version, e.g. import.meta.env.VITE_APP_VERSION. */
  version: string
  /** The parsed changelog (parseChangelogs(...).lines). */
  releases: readonly ReleaseLine[]
  /** The line the user saw last; localStorage under storageKey by default. */
  readSeen?: (() => Maybe<string | null | undefined>) | undefined
  /** Stores the line the user saw; localStorage under storageKey by default. */
  writeSeen?: ((line: string) => Maybe<void>) | undefined
  storageKey?: string | undefined
  /** The changelog page, shown as "Earlier versions". */
  to?: RouteLocationRaw | undefined
}>(), { storageKey: defaultStorageKey })
/** All of it, in a dialog: for a lasting "What's new" in a menu. */
const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ close: [] }>()
defineSlots<{
  /** A picture of the newest thing, at the top of the panel. */
  picture?: (scope: { line: ReleaseLine }) => unknown
}>()

/** How many new things the panel names beside the first; the others are in the dialog. */
const most = 2
/** The page is there and at rest before something comes into its corner, in ms. */
const calm = 1200
/** Stood this long, it was seen: it goes with the next page, in ms. */
const seenAfter = 10_000

const { t, locale } = useI18n()
const id = useId()
const route = useRoute()
const panel = useTemplateRef<HTMLElement>('panel')
/** The line this person saw last, once that is known. */
const last = ref<string>()
/** What came since then, newest first, also when nothing of it is worth the corner. Read off `releases`: they may come in another language. */
const missed = computed(() => {
  const running = versionLine(props.version)
  return running && last.value ? linesSince(linesOf(props.releases, props.version), running, last.value) : []
})
/** It is worth the corner. */
const telling = ref(false)
const news = computed(() => (telling.value ? missed.value : []))
const shown = ref(false)
let remember: string | undefined
let since = 0
let timer: ReturnType<typeof setTimeout> | undefined
let unmounted = false
/** Read from the menu, before it was known whether there is something to say. */
let opened = false

const groupLabels: Record<ChangeGroup, string> = { Features: 'ui.groupFeatures', Fixes: 'ui.groupFixes', Changes: 'ui.groupChanges', Security: 'ui.groupSecurity' }
const newest = computed(() => news.value[0])
const features = computed(() => (newest.value ? mergedGroups(newest.value).find(({ group }) => group === 'Features') : undefined))
/** The name of the release stands for its first new thing. It is said once more, in the words of the release or in its own. */
const first = computed(() => features.value?.items[0])
const sentence = computed(() => newest.value?.intro || first.value)
/** Whom it is for, when it is not for everybody: nobody is led to what is not there for them. */
const whom = computed(() => (first.value === undefined ? undefined : features.value?.audiences?.[first.value]))
const others = computed(() => features.value?.items.slice(1, 1 + most) ?? [])
/** Where it can be tried. Only this one: the Button stands under its words. */
const way = computed(() => (first.value === undefined ? undefined : features.value?.leads?.[first.value]))
const outside = (to: string): boolean => /^https?:/.test(to)
const total = computed(() => news.value.flatMap(mergedGroups).reduce((sum, { items }) => sum + items.length, 0))
const also = computed(() => new Intl.ListFormat(locale.value, { type: 'conjunction' }).format(news.value.slice(1).filter(hasFeatures).map(({ title }) => title)))
/** From the menu: what came last, whether it was seen or not. */
const lines = computed(() => {
  if (missed.value.length > 0) return missed.value
  const running = versionLine(props.version)
  return linesOf(props.releases, props.version).filter(({ line }) => running === undefined || compareVersions(line, running) <= 0).slice(0, 1)
})
const stamp = (line: ReleaseLine, words: 'ui.whatsNewIn' | 'ui.versionOf'): string => {
  const day = dayOfLine(line)
  return [t(words, { version: line.line }), ...(day ? [formatDate(day, locale.value)] : [])].join(', ')
}

async function store(line: string): Promise<void> {
  try {
    await (props.writeSeen ? props.writeSeen(line) : writeLocal(line, props.storageKey))
  } catch {
    // shown once more at the next visit; nothing the person could do about it
  }
}

const ask = (): Maybe<string | null | undefined> => (props.readSeen ? props.readSeen() : readLocal(props.storageKey))
onMounted(async () => {
  let seen: string | null | undefined
  try {
    seen = await ask()
  } catch {
    return // unknown: stay silent rather than show the notes on every load
  }
  if (unmounted) return
  const decision = decideWhatsNew(linesOf(props.releases, props.version), props.version, seen)
  last.value = versionLine(seen)
  remember = decision.remember
  if (decision.show === undefined) {
    if (remember !== undefined) void store(remember)
    return
  }
  telling.value = true
  if (open.value || opened) readUp()
  else wait()
})
onBeforeUnmount(() => {
  unmounted = true
  clearTimeout(timer)
  settle()
})

/** Not over a dialog, not in a page nobody sees, not while a phone's keyboard is up. */
const busy = (): boolean => topModal.value !== null || document.hidden || (matchMedia('(pointer: coarse)').matches && document.activeElement?.matches('input, textarea, [contenteditable]') === true)
function wait(): void {
  timer = setTimeout(() => (busy() ? wait() : void showUnseen()), calm)
}
/** Asked once more: it may have been read in another tab since this page was opened. Without an answer nobody knows, and it does not come. */
async function showUnseen(): Promise<void> {
  let seen: string | undefined
  try {
    seen = versionLine(await ask())
  } catch {
    return
  }
  if (unmounted || opened || (seen !== undefined && compareVersions(seen, remember!) >= 0)) return
  // The answer took its time: somebody may have opened a dialog meanwhile.
  if (busy()) wait()
  else await show()
}

const lift = '--ui-toast-lift'
let sized: ResizeObserver | undefined
let before = ''
async function show(): Promise<void> {
  if (open.value) return
  shown.value = true
  since = performance.now()
  await nextTick()
  const root = document.documentElement
  if (!panel.value) return
  // Toasts come above it; it stands itself above whatever the page already has down there.
  const under = getComputedStyle(root).getPropertyValue(lift).trim() || '0px'
  panel.value.style.setProperty('--_lift', under)
  panel.value.showPopover()
  before = root.style.getPropertyValue(lift)
  const raise = (): void => root.style.setProperty(lift, `calc(${under} + ${panel.value?.offsetHeight ?? 0}px + var(--ui-space-3))`)
  raise()
  // A phone that is turned, larger letters: it is as high as its words need then.
  sized = new ResizeObserver(raise)
  sized.observe(panel.value)
}
/** The corner belongs to the toasts again. */
function settle(): void {
  if (!shown.value) return
  shown.value = false
  sized?.disconnect()
  if (before) document.documentElement.style.setProperty(lift, before)
  else document.documentElement.style.removeProperty(lift)
}

/** Closed, followed or read in full: seen. */
async function close(): Promise<void> {
  if (!shown.value) return
  const back = panel.value?.contains(document.activeElement) ? rememberFocus(panel.value) : undefined
  panel.value?.hidePopover()
  settle()
  back?.()
  if (remember !== undefined) await store(remember)
  emit('close')
}
/** `elsewhere`: opened in another tab, it leaves the panel where it is. Seen it is either way. */
function follow(elsewhere: boolean): void {
  if (!elsewhere) void close()
  else if (remember !== undefined) void store(remember)
}
function readAll(): void {
  open.value = true
}
/** Read before it could come into the corner: it comes no more. */
function readUp(): void {
  opened = true
  clearTimeout(timer)
  if (shown.value) void close()
  else if (news.value.length > 0 && remember !== undefined) void store(remember)
}
watch(open, (is) => { if (is) readUp() })
watch(() => route?.path, () => { if (shown.value && performance.now() - since > seenAfter) void close() })
</script>

<template>
  <div class="ui-whats-new-root">
    <section v-if="newest" ref="panel" popover="manual" class="ui-whats-new ui-panel" :aria-labelledby="`${id}-title`" @keydown.esc.stop="close">
      <div v-if="$slots.picture" class="ui-whats-new__picture"><slot name="picture" :line="newest" /></div>
      <header class="ui-whats-new__head">
        <div>
          <h2 :id="`${id}-title`" class="ui-whats-new__title">{{ newest.title }}</h2>
          <p class="ui-whats-new__stamp">{{ stamp(newest, 'ui.whatsNewIn') }}</p>
        </div>
        <Button variant="ghost" size="sm" :label="t('ui.close')" @click="close"><template #icon><Icon name="x" /></template></Button>
      </header>
      <p v-if="sentence"><strong v-if="whom" class="ui-whats-new__whom">{{ whom }}: </strong>{{ sentence }}</p>
      <ul v-if="others.length > 0" class="ui-whats-new__features">
        <WhatsNewItem v-for="(item, at) in others" :key="at" :text="item" :audience="features?.audiences?.[item]" :lead="features?.leads?.[item]" @follow="follow" />
      </ul>
      <p v-if="also" class="ui-whats-new__also">{{ t('ui.whatsNewAlso', { what: also }) }}</p>
      <div class="ui-whats-new__ways">
        <Button v-if="way" size="sm" v-bind="outside(way.to) ? { href: way.to, target: '_blank', rel: 'noopener' } : { to: way.to }" @click="follow(outside(way.to) || $event.metaKey || $event.ctrlKey || $event.shiftKey)">{{ way.label }}</Button>
        <Button size="sm" :variant="way ? 'ghost' : 'secondary'" @click="readAll">{{ t('ui.whatsNewAll', { n: total }, total) }}</Button>
      </div>
    </section>
    <!-- The newest one is the title, the ones before it are its chapters. -->
    <Dialog v-model="open" :title="lines[0]?.title ?? t('ui.whatsNew')" :description="lines[0] && stamp(lines[0], 'ui.versionOf')">
      <div class="ui-whats-new__lines">
        <p v-if="lines.length === 0">{{ t('ui.whatsNewNone', { version }) }}</p>
        <section v-for="(line, nth) in lines" :key="line.line">
          <template v-if="nth > 0">
            <h3 class="ui-whats-new__title">{{ line.title }}</h3>
            <p class="ui-whats-new__stamp">{{ stamp(line, 'ui.versionOf') }}</p>
          </template>
          <p v-if="line.intro" class="ui-whats-new__intro">{{ line.intro }}</p>
          <template v-for="list in mergedGroups(line)" :key="list.group">
            <component :is="nth > 0 ? 'h4' : 'h3'" class="ui-whats-new__group">{{ t(groupLabels[list.group]) }}</component>
            <ul class="ui-whats-new__items"><WhatsNewItem v-for="(item, at) in list.items" :key="at" :text="item" :audience="list.audiences?.[item]" :lead="list.leads?.[item]" @follow="(elsewhere) => (open = elsewhere)" /></ul>
          </template>
        </section>
      </div>
      <template v-if="to" #actions><Button variant="ghost" :to="to" @click="open = false">{{ t('ui.whatsNewEarlier') }}</Button></template>
    </Dialog>
    <p class="ui-visually-hidden" role="status">{{ shown && newest ? `${t('ui.whatsNewIn', { version: newest.line })}: ${newest.title}` : '' }}</p>
  </div>
</template>

<style scoped>
.ui-whats-new-root { display: contents; }
/* In the corner where toasts come, above what the page has at its foot; they come above this one. */
.ui-whats-new {
  --ui-origin-x: 100%;
  --ui-origin-y: 100%;
  --_gap: var(--ui-space-4);
  --_foot: calc(var(--_gap) + max(env(safe-area-inset-bottom, 0px), var(--ui-sticky-bottom, 0px)) + max(var(--_lift, 0px), var(--ui-toast-bar, 0px)));
  position: fixed;
  inset-block: auto var(--_foot);
  inset-inline: auto calc(var(--_gap) + var(--ui-toast-dock, 0px));
  z-index: var(--ui-z-overlay);
  flex-direction: column;
  gap: var(--ui-space-3);
  width: min(24rem, calc(100% - 2 * var(--_gap)));
  max-height: calc(100dvh - var(--_foot) - var(--_gap) - var(--ui-topbar-h, 0px));
  margin: 0;
  padding: var(--ui-card-p);
  overflow: auto;
  overscroll-behavior: contain;
  overflow-wrap: anywhere;
  border: var(--ui-border-width) solid var(--ui-raised-line);
  border-radius: var(--ui-radius-card);
  background: var(--ui-raised);
  box-shadow: var(--ui-shadow-md);
  color: var(--ui-ink);
  font-size: var(--ui-text-sm);
}
[dir="rtl"] .ui-whats-new { --ui-origin-x: 0; }
/* Only while it is open: a display on the closed one would overrule the browser's display: none. */
.ui-whats-new:popover-open { display: flex; }
.ui-whats-new > * { flex: none; }
.ui-whats-new__picture { margin: calc(-1 * var(--ui-card-p)) calc(-1 * var(--ui-card-p)) var(--ui-space-1); border-block-end: var(--ui-border-width) solid var(--ui-raised-line); background: var(--ui-sunk); }
.ui-whats-new__head { display: flex; align-items: start; justify-content: space-between; gap: var(--ui-space-3); }
/* The cross stands on the line of the title, with its lines on the edge of the text. */
.ui-whats-new__head > .ui-button { margin-block: calc((var(--ui-text-lg) * var(--ui-leading-tight) - var(--ui-control-h-sm)) / 2); margin-inline-end: calc((var(--ui-control-h-sm) - var(--ui-icon-sm)) / -2); }
.ui-whats-new__head > div { min-width: 0; }
.ui-whats-new__whom { font-weight: var(--ui-weight-semibold); }
.ui-whats-new__title { font-size: var(--ui-text-lg); }
.ui-whats-new__stamp { margin-block-start: var(--ui-space-1); color: var(--ui-muted); font-size: var(--ui-text-sm); }
.ui-whats-new__also { color: var(--ui-muted); }
.ui-whats-new__ways { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); }
/* The words of a way come from the changelog, in any length. */
.ui-whats-new__ways > .ui-button { max-width: 100%; padding-block: var(--ui-space-1); white-space: normal; }
/* A phone has no corner to spare: what it is about, the way there, and the way to all of it. */
@media (max-width: 40rem) {
  .ui-whats-new { width: calc(100% - 2 * var(--_gap)); }
  .ui-whats-new :is(.ui-whats-new__picture, .ui-whats-new__features, .ui-whats-new__also) { display: none; }
}

.ui-whats-new__lines { display: flex; flex-direction: column; gap: var(--ui-space-8); overflow-wrap: anywhere; }
.ui-whats-new__lines section > :first-child { margin-block-start: 0; }
.ui-whats-new__intro { margin-block-start: var(--ui-space-3); }
.ui-whats-new__group { margin-block: var(--ui-space-5) var(--ui-space-2); font-family: inherit; font-size: var(--ui-text-md); font-weight: var(--ui-weight-semibold); letter-spacing: normal; }
:is(.ui-whats-new__features, .ui-whats-new__items) { display: flex; flex-direction: column; gap: var(--ui-space-2); margin: 0; padding-inline-start: var(--ui-space-5); color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
:is(.ui-whats-new__features, .ui-whats-new__items) ::marker { color: var(--ui-muted); }
</style>
