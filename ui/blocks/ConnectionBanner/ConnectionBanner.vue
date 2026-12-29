<script setup lang="ts">
// ConnectionBanner: says what keeps the page from its server and what still works (D34), over
// useLiveStatus(). A notice that hangs over the top bar and never moves the page: nothing for the first
// moment, then the whole sentence once, then a small sign for as long as it lasts, and a word when it
// is over. What needs the person (the session, the version) stays until it is solved or closed.
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch, type MaybeRefOrGetter } from 'vue'
import { useI18n } from 'vue-i18n'
import type { LiveConnection } from '@/api/runtime'
import { useLiveStatus } from '@/api/vue'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import { formatDateTime, formatTime } from '../../format'
import { useNow } from '../../now'
import { clearOf, gapOf, type Spot } from './clear'
import { useConnection, type Cause } from './connection'

const props = withDefaults(defineProps<{
  /** The connection to watch; the provided pair's by default. Read once. */
  connection?: MaybeRefOrGetter<LiveConnection> | undefined
  /** Tries again: a new pair, a sign-in. Reloads the page by default. A promise keeps the Button busy, a refused one is said. */
  reconnect?: (() => unknown) | undefined
  /** Whether the application still has somebody signed in: then an ended connection is one that is being replaced. */
  signedIn?: boolean | undefined
  /** The server speaks a newer version than this page can. */
  outdated?: boolean | undefined
  /** What still works in this application, in place of the general sentence. */
  still?: string | undefined
  /** Shows this instead of the live state; docs and previews only. */
  force?: Cause | 'back' | undefined
}>(), { signedIn: undefined })
const { t, locale } = useI18n()

const { cause: found, since, back } = useConnection(useLiveStatus(props.connection), () => props.outdated, () => props.signedIn)
const cause = computed(() => props.force === 'back' ? undefined : props.force ?? found.value)
/** What has come back. The network alone is no connection yet. */
const isBack = computed(() => cause.value ? undefined : props.force === 'back' ? 'connection' as const : back.value)
const backWord = computed(() => t(isBack.value === 'network' ? 'ui.connectionOnline' : 'ui.connectionBack'))
/** What only the person can solve. */
const asks = computed(() => cause.value === 'session' || cause.value === 'version')

/** A laptop that is opened in the morning lost its server yesterday. */
const today = useNow('minute', () => !!cause.value)
const time = computed(() => {
  const from = since.value ?? (props.force && today.value)
  if (!from) return undefined
  const text = from.toDateString() === today.value.toDateString() ? formatTime(from, locale.value) : formatDateTime(from, locale.value, { weekday: 'short', hour: 'numeric', minute: '2-digit' })
  // "2:32 PM" is one word.
  return text.replace(/\s/g, '\u00a0')
})
const waits = { offline: ['ui.connectionOffline', 'ui.connectionOfflineSince', 'ui.connectionOfflineStill', 'ui.connectionOfflineStillSince'], server: ['ui.connectionServer', 'ui.connectionServerSince', 'ui.connectionServerStill', 'ui.connectionServerStillSince'] } as const
/** `still`: after a try that failed. */
function titleOf(still = false): string {
  if (cause.value !== 'offline' && cause.value !== 'server') return cause.value ? t(cause.value === 'session' ? 'ui.connectionSession' : 'ui.connectionVersion') : ''
  return t(waits[cause.value][(time.value ? 1 : 0) + (still ? 2 : 0)]!, { time: time.value ?? '' })
}
const title = computed(() => titleOf(failed.value))
const text = computed(() => {
  if (asks.value) return t(cause.value === 'session' ? 'ui.connectionSessionStill' : 'ui.connectionVersionStill')
  return props.still ?? t('ui.connectionStill')
})
const icon = computed(() => ({ offline: 'wifi-off', server: 'loader-circle', session: 'lock', version: 'refresh-cw' } as const)[cause.value ?? 'offline'])
const sign = computed(() => t({ offline: 'ui.offline', server: 'ui.reconnecting', session: 'ui.connectionSignedOut', version: 'ui.connectionOutdated' }[cause.value ?? 'offline']))
const word = computed(() => cause.value === 'session' ? t('ui.signIn') : cause.value === 'version' ? t('ui.reload') : t('ui.connectionTry'))

// ---- the whole sentence once, then the sign ----
const root = ref<HTMLElement | null>(null)
const small = ref(false)
const busy = ref(false)
const failed = ref(false)
let over = false
/** The person opened it, or waits for what they tried: then it is shown whatever lies under it. */
let wanted = false
/** Under a pointer, under the keyboard, or at work. */
const inUse = (): boolean => over || busy.value || !!root.value?.querySelector('.ui-connection__notice:focus-visible, .ui-connection__notice :focus-visible')
let timer: ReturnType<typeof setTimeout> | undefined
function shrinkSoon(): void {
  clearTimeout(timer)
  if (cause.value && !asks.value && !props.force) timer = setTimeout(() => { if (inUse()) shrinkSoon(); else small.value = true }, 8000)
}
function open(): void {
  small.value = false
  shrinkSoon()
}
function shut(): void {
  clearTimeout(timer)
  over = wanted = false
  small.value = true
}
function reopen(): void {
  wanted = true
  open()
}
// What is tried belongs to its cause: a late answer says nothing about the next one.
let attempt = 0
watch(cause, () => { attempt++; busy.value = failed.value = over = wanted = false; open() }, { flush: 'sync' })
onBeforeUnmount(() => clearTimeout(timer))
async function run(): Promise<void> {
  if (!props.reconnect) return location.reload()
  const mine = ++attempt
  busy.value = true
  failed.value = false
  let late: ReturnType<typeof setTimeout> | undefined
  // Whoever signs in takes the time they need; a try that does not answer has failed.
  const wait = asks.value ? [] : [new Promise((_, reject) => { late = setTimeout(reject, 10_000) })]
  const refused = await Promise.race([Promise.resolve().then(props.reconnect), ...wait]).then(() => false, () => true)
  clearTimeout(late)
  if (mine !== attempt) return
  busy.value = false
  failed.value = refused
  // Closed meanwhile: whoever has tried wants to know.
  if (refused) reopen()
  else shrinkSoon()
}

/** Higher than the bar over a banner that stays: then the notice hangs under that banner, so that Stop is free. */
const under = ref(false)
/** Beside what can be pressed in the bar. Where no bar stands over the page, or under a banner that stays, what is said there would lie on its title. */
const spot = shallowRef<Spot>()
const rem = (): number => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
/** Less room than a phone gives it: 26rem, as below. */
const tight = computed(() => (spot.value?.room ?? Infinity) < 26 * rem())
let size: ResizeObserver | undefined
const shell = (): ParentNode => root.value?.closest('.ui-app-shell') ?? document
function fit(): void {
  const notice = root.value?.querySelector<HTMLElement>('.ui-connection__notice')
  if (!root.value || !notice) return
  const style = getComputedStyle(root.value)
  const banner = parseFloat(style.getPropertyValue('--ui-shell-banner')) || 0
  // It begins 0.25rem under the edge and may reach 0.5rem over the margin of the banner.
  const spare = rem() / 4
  const bar = (parseFloat(style.top) || 0) - banner
  const sign = notice.dataset['small'] !== undefined
  // Where it would lie on what one reads or presses it begins as the sign, which says the rest when it is pressed.
  const begin = (): void => {
    if (sign || asks.value || props.force || wanted) return
    // Still on its way in: it goes again without a flash of its words.
    if (notice.classList.contains('ui-connection-enter-active')) notice.style.visibility = 'hidden'
    // Not while the browser reports sizes: the shell measures itself anew when something changes among its banners.
    const mine = attempt
    requestAnimationFrame(() => { if (mine === attempt && !wanted) small.value = true })
  }
  if (!sign) under.value = banner > 0 && notice.offsetHeight > bar + spare
  const main = shell().querySelector('main')
  if (!main) return void (spot.value = undefined)
  // Under a banner that stays, too; its sign sits on the edge of that banner.
  if ((bar <= 0 && banner <= 0) || (under.value && !sign)) {
    const beside = !sign && banner <= 0
    // Narrower than 15rem it has so many lines that it would reach down to what stands under the title.
    spot.value = clearOf(root.value, notice, main, 4 * spare, beside ? { least: 60 * spare } : {})
    if (beside && spot.value?.down !== undefined) begin()
    return
  }
  // The sign sits across the lower edge of the bar: where panes begin right under it, half of it lies on the line of their heads.
  const beside = sign && main.querySelector('.ui-panes:not([data-room="narrow"]) h1') ? clearOf(root.value, notice, main, 4 * spare, { reach: notice.offsetHeight / 2 }) : undefined
  if (beside && beside.down === undefined) return void (spot.value = beside)
  const top = shell().querySelector('.ui-app-shell__top')
  // Over a banner that stays it takes the whole bar, and a pane that covers a phone covers the bar as well.
  const free = banner > 0 || !top ? undefined : main.querySelector('.ui-panes[data-covers~="in"]') ? null : gapOf(root.value, notice, top, 2 * spare, sign ? notice.offsetWidth : 52 * spare)
  spot.value = free ?? undefined
  if (free === null) begin()
}
/** Called when a notice comes, and when its size or that of the place changes. */
function observe(notice?: Element): void {
  if (typeof ResizeObserver === 'undefined' || !root.value) return
  size ??= new ResizeObserver(fit)
  size.disconnect()
  // Its height follows the bar and the banner, its width the shell.
  size.observe(root.value.querySelector('.ui-connection__place')!)
  if (notice) size.observe(notice)
}
onMounted(() => {
  observe(root.value?.querySelector('.ui-connection__notice') ?? undefined)
  // Another page has another title, a title says something else after a while, and scrolled away it stands in the bar of the page.
  watch(() => !!cause.value || !!isBack.value, (shown, _, cleanup) => {
    const main = shell().querySelector('main')
    if (!shown || !main) return
    let frame = 0
    const later = (): void => { cancelAnimationFrame(frame); frame = requestAnimationFrame(fit) }
    const words = new MutationObserver(later)
    words.observe(main, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['data-shown'] })
    // A pane that slides in stands at its place only then.
    main.addEventListener('transitionend', later)
    cleanup(() => { words.disconnect(); main.removeEventListener('transitionend', later); cancelAnimationFrame(frame) })
  }, { immediate: true, flush: 'post' })
})
onBeforeUnmount(() => size?.disconnect())

// What had the keyboard goes with the notice: it goes on at what comes, and when all is well, where the person was
// before, else on the page.
let focused = false
let came: HTMLElement | undefined
function onFocusin({ relatedTarget }: FocusEvent): void {
  if (relatedTarget instanceof HTMLElement && !root.value?.contains(relatedTarget)) came = relatedTarget
}
const onLeave = (notice: Element): void => { focused = notice.contains(document.activeElement) }
function goOn(notice?: Element): void {
  if (focused && document.activeElement === document.body) {
    if (cause.value) (notice as HTMLElement | undefined)?.focus({ preventScroll: true })
    else {
      came?.focus({ preventScroll: true })
      if (document.activeElement === document.body) shell().querySelector<HTMLElement>('main')?.focus({ preventScroll: true })
    }
  }
  focused = false
}
</script>

<template>
  <div ref="root" class="ui-connection" data-sticks @focusin="onFocusin">
    <!-- Said once per cause, whatever is shown of it. -->
    <p class="ui-visually-hidden" :role="asks ? 'alert' : 'status'">{{ isBack ? backWord : cause ? `${titleOf()}. ${text}` : '' }}</p>
    <p class="ui-visually-hidden" role="status">{{ !failed ? '' : asks ? t('ui.connectionTryFailed') : `${title}.` }}</p>
    <div class="ui-connection__place" :data-under="under || undefined" :data-tight="tight || undefined" :data-spot="spot && (spot.room !== undefined ? 'gap' : spot.down === undefined ? 'beside' : 'below')" :style="spot && { '--_start': `${spot.start}px`, '--_down': `${spot.down ?? 0}px`, ...(spot.room === undefined ? {} : { '--_room': `${spot.room}px` }), ...(spot.high === undefined ? {} : { '--_high': `${spot.high}px` }) }">
      <Transition name="ui-connection" mode="out-in" @enter="observe" @before-leave="onLeave" @after-leave="cause || goOn()" @after-enter="goOn">
        <div v-if="isBack" key="back" class="ui-connection__notice" data-small data-tone="success" aria-hidden="true"><Icon name="check" size="sm" />{{ backWord }}</div>
        <button v-else-if="cause && small" key="small" type="button" class="ui-connection__notice" data-small aria-expanded="false" @click="reopen"><Icon :name="icon" size="sm" :busy="cause === 'server'" />{{ sign }}</button>
        <div v-else-if="cause" :key="cause" class="ui-connection__notice" tabindex="-1" @pointerenter="over = true" @pointerleave="over = false" @keydown.esc.stop="shut">
          <Icon :name="icon" :busy="cause === 'server'" class="ui-connection__icon" />
          <p class="ui-connection__text"><strong>{{ title }}</strong> <span>{{ text }}</span> <span v-if="failed && asks" class="ui-connection__failed">{{ t('ui.connectionTryFailed') }}</span></p>
          <Button v-if="asks || reconnect" size="sm" class="ui-connection__act" :variant="asks ? 'primary' : 'secondary'" data-action="reconnect" :loading="busy" @click="run">{{ word }}</Button>
          <Button size="sm" variant="ghost" class="ui-connection__close" :label="t('ui.close')" @click="shut"><template #icon><Icon name="x" size="sm" /></template></Button>
        </div>
      </Transition>
    </div>
  </div>
</template>

<style scoped>
/* Over the title that stays in the bar of a phone, too (AppShell.css): what is said here has something to press. */
/* The page's title and its main action begin at the page's margin. The place ends just above them and
   goes up over the top bar to the edge of the screen: the notice stands on its end, and one that is
   taller starts at the top. Whose account it is, a banner that stays in the shell, is never covered: there the place
   ends at that banner. Where no bar stands over the banner, or the notice is taller than the bar, it hangs under
   the banner. The box itself has no height, so nothing moves. */
.ui-connection { --_top: var(--ui-sticky-top, 0px); container-type: inline-size; position: sticky; top: var(--_top); z-index: calc(var(--ui-z-sticky) + 4); height: 0; pointer-events: none; }
.ui-connection__place {
  position: absolute;
  inset-inline: 0;
  --_banner: var(--ui-shell-banner, 0px);
  --_bar: calc(var(--_top) - var(--_banner));
  --_under: max(0px, var(--_banner) - 100 * var(--_bar));
  /* How far it reaches past the bar: to the page's title, or over the margin of the banner alone. */
  --_past: max(var(--ui-space-2), var(--ui-page-p) - var(--ui-space-1) - min(100 * var(--_banner), 100 * var(--_bar)));
  top: calc(-1 * var(--_top));
  height: calc(var(--_bar) + var(--_under) + var(--_past));
  padding-block-start: var(--_under);
  display: flex;
  align-items: safe flex-end;
  justify-content: center;
}
.ui-connection__notice {
  display: flex;
  align-items: center;
  gap: var(--ui-space-3);
  max-width: min(44rem, var(--_room, 100% - 2 * var(--ui-space-3)));
  margin-block-start: var(--ui-space-1);
  padding: var(--ui-space-2) var(--ui-space-2) var(--ui-space-2) var(--ui-space-4);
  border: var(--ui-border-width) solid var(--ui-raised-line);
  border-radius: var(--ui-radius-card);
  /* The board of a Banner in a look that has one, as a Toast. */
  color-scheme: var(--ui-banner-scheme);
  background: color-mix(in srgb, var(--ui-banner-ground) calc(100% * var(--ui-banner-lit)), var(--ui-raised));
  box-shadow: var(--ui-shadow-md);
  color: var(--ui-ink);
  font-size: var(--ui-text-sm);
  line-height: var(--ui-leading-tight);
  text-align: start;
  pointer-events: auto;
}
.ui-connection__icon { flex: none; color: var(--ui-muted); }
/* One line where there is room, else the cause over what follows from it. */
.ui-connection__text { flex: 1; min-width: 0; display: flex; flex-wrap: wrap; gap: 0.125rem var(--ui-space-2); margin: 0; }
.ui-connection__text > strong { font-weight: var(--ui-weight-semibold); }
.ui-connection__text > span { color: var(--ui-ink-2); text-wrap: balance; }
.ui-connection__text > .ui-connection__failed { color: var(--ui-ink); font-weight: var(--ui-weight-medium); }
.ui-connection__close { margin-inline-start: calc(-1 * var(--ui-space-2)); }

/* On a phone, and in a gap that is as narrow, the words need the room: the cause and since when stand in one line. */
.ui-connection__place[data-tight] .ui-connection__icon { display: none; }
.ui-connection__place[data-tight] > .ui-connection__notice:not([data-small]) { padding-block: var(--ui-space-1); }
@container (max-width: 26rem) {
  .ui-connection__icon { display: none; }
  /* No higher than the bar, a finger's Button in it, too: over a banner that stays it has no other room. */
  .ui-connection__notice:not([data-small]) { padding-block: var(--ui-space-1); }
}
.ui-connection__place[data-under] { --_under: min(100 * var(--_banner), var(--_top)); --_past: calc(var(--ui-page-p) - var(--ui-space-1)); height: calc(var(--_top) + var(--_past)); }
/* On a small one, or with large letters, the Button goes under the words. */
@container (max-width: 20rem) {
  .ui-connection__notice:not([data-small]) { flex-wrap: wrap; row-gap: var(--ui-space-1); padding-inline-start: var(--ui-space-3); }
  .ui-connection__text { flex-basis: 60%; }
  .ui-connection__act { order: 1; }
}

/* The sign may stay for an hour: it sits across the lower edge of the top bar, or of the banner that stays, on its margin. */
/* Over the field that heads a page it is no higher than the margin there. */
.ui-connection__notice[data-small] { --_sign: clamp(1.25rem, var(--_high, 1.75rem), 1.75rem); position: absolute; inset-block-start: max(var(--ui-space-1), var(--_top) - 0.875rem + min(100 * var(--_banner), 0.125rem)); margin: 0; gap: var(--ui-space-2); min-height: var(--_sign); padding: 0 var(--ui-space-3); border-radius: var(--ui-radius-pill); }
/* A finger's reach around the small one. */
@media (pointer: coarse) { button.ui-connection__notice::after { content: ""; position: absolute; inset: calc((var(--_sign) - var(--ui-touch-min)) / 2) 0; } }
@media (hover: hover) { button.ui-connection__notice:hover { background: var(--ui-surface-2); } }
.ui-connection__notice[data-tone="success"] > :first-child { color: var(--ui-success-ink); }

/* In a gap of the bar. No bar over the page: beside its title and before its buttons, in two lines where that has to be, or under them (clear.ts). */
.ui-connection__place[data-spot] { justify-content: flex-start; }
.ui-connection__place[data-spot] > .ui-connection__notice { margin-inline-start: var(--_start); }
/* The bar holds all of it there: it does not reach into the line of the page's title, where another page has its actions. Without a bar it hangs from the edge. */
.ui-connection__place[data-spot="gap"] { --_past: 0px; }
.ui-connection__place[data-spot="below"] { top: var(--_down); padding: 0; align-items: flex-start; }
.ui-connection__place[data-spot="below"] > .ui-connection__notice[data-small] { inset-block-start: 0; }

/* Panes begin with their heads right under the bar, where another page has its margin: nothing reaches into them. */
:global(.ui-app-shell:has(.ui-panes) .ui-connection__place) { --_past: 0px; }
/* On a phone the pane that is open covers the bars, and its head has the way back and the name: the notice hangs under it.
   As high as Panes makes it. */
:global(.ui-app-shell:has(.ui-panes[data-covers~="in"]) .ui-connection__place) { top: calc(env(safe-area-inset-top, 0px) + max(var(--ui-control-h) + 2 * var(--ui-space-2), 3.25rem) - var(--ui-sticky-top, 0px)); height: auto; padding: 0; }
/* The sign lies on the edge of that head, between its second line and the first of the page: no higher than what is free there. */
:global(.ui-app-shell:has(.ui-panes[data-covers~="in"]) .ui-connection__notice[data-small]) { --_sign: 1.25rem; inset-block-start: -0.5rem; }

.ui-connection-enter-active { transition: translate var(--ui-duration) var(--ui-ease-out), opacity var(--ui-duration) var(--ui-ease-out); }
.ui-connection-leave-active { transition: translate var(--ui-duration-fast) var(--ui-ease-out), opacity var(--ui-duration-fast) var(--ui-ease-out); }
.ui-connection-enter-from, .ui-connection-leave-to { translate: 0 calc(-1 * var(--ui-travel)); opacity: 0; }
</style>
