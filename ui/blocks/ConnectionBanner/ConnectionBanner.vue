<script setup lang="ts">
// ConnectionBanner: says what keeps the page from its server and what still works (D34), over
// useLiveStatus(). A line of its own at the foot of the page, over the tabs of a phone: the page gives it
// the room, so nothing lies under it and what one reads stays where it is (D203). Nothing for the first
// moment, then the whole sentence on the ground of a warning, after a while a quiet line, and a word when it is over.
import { computed, onBeforeUnmount, ref, watch, type MaybeRefOrGetter } from 'vue'
import { useI18n } from 'vue-i18n'
import type { LiveConnection } from '@/api/runtime'
import { useLiveStatus } from '@/api/vue'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import { formatDateTime, formatTime } from '../../format'
import { useNow } from '../../now'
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
/** It turns while the word is new: at the foot of a page that is read for an hour nothing goes round. */
const turns = computed(() => cause.value === 'server' && !quiet.value)
const icon = computed(() => isBack.value ? 'check' : turns.value ? 'loader-circle' : ({ offline: 'wifi-off', server: 'wifi-off', session: 'lock', version: 'refresh-cw' } as const)[cause.value ?? 'offline'])
const word = computed(() => cause.value === 'session' ? t('ui.signIn') : cause.value === 'version' ? t('ui.reload') : t('ui.connectionTry'))

// ---- the whole sentence once, then quiet ----
/** Said often enough: it stays for as long as it lasts, without its colour. What asks for the person stays loud. */
const quiet = ref(false)
const busy = ref(false)
const failed = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined
function say(): void {
  clearTimeout(timer)
  quiet.value = false
  if (cause.value && !asks.value && !props.force) timer = setTimeout(() => { quiet.value = true }, 8000)
}
// What is tried belongs to its cause: a late answer says nothing about the next one.
let attempt = 0
watch(cause, () => { attempt++; busy.value = failed.value = false; say() }, { flush: 'sync' })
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
  // Whoever has tried wants to know.
  if (refused) say()
}

// The Button goes when all is well, and the keyboard with it: back to where the person was before, else on the page.
const root = ref<HTMLElement | null>(null)
let came: HTMLElement | undefined
function onFocusin({ relatedTarget }: FocusEvent): void {
  if (relatedTarget instanceof HTMLElement && !root.value?.contains(relatedTarget)) came = relatedTarget
}
let held = false
watch(cause, () => { held = !!root.value?.contains(document.activeElement) }, { flush: 'pre' })
watch(cause, () => {
  if (!held || document.activeElement !== document.body) return
  came?.focus({ preventScroll: true })
  if (document.activeElement === document.body) (root.value?.closest('.ui-app-shell') ?? document).querySelector<HTMLElement>('main')?.focus({ preventScroll: true })
}, { flush: 'post' })
</script>

<template>
  <div ref="root" class="ui-connection" data-foot data-sticks @focusin="onFocusin">
    <!-- Said once per cause, whatever is shown of it. -->
    <p class="ui-visually-hidden" :role="asks ? 'alert' : 'status'">{{ isBack ? backWord : cause ? `${titleOf()}. ${text}` : '' }}</p>
    <p class="ui-visually-hidden" role="status">{{ !failed ? '' : asks ? t('ui.connectionTryFailed') : `${title}.` }}</p>
    <Transition name="ui-connection">
      <div v-if="cause || isBack" class="ui-connection__notice" :data-tone="isBack ? 'success' : quiet ? undefined : 'warning'">
        <p class="ui-connection__text">
          <strong><Icon :name="icon" size="sm" :busy="turns" />{{ isBack ? backWord : title }}</strong> <span v-if="cause">{{ text }}</span> <span v-if="failed && asks" class="ui-connection__failed">{{ t('ui.connectionTryFailed') }}</span>
        </p>
        <Button v-if="cause && (asks || reconnect)" size="sm" :variant="asks ? 'primary' : 'secondary'" data-action="reconnect" :loading="busy" @click="run">{{ word }}</Button>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
/* After the page and over what stands at the foot of the screen (AppShell's tabs), in the flow: the page is as much shorter.
   AppShell measures it (`data-foot`), and what else sticks to the lower edge stands on it (--ui-sticky-bottom). */
.ui-connection { order: 1; position: sticky; bottom: var(--ui-shell-tabs, 0px); z-index: calc(var(--ui-z-sticky) + 1); overflow: clip; container-type: inline-size; }
.ui-connection__notice {
  --_tint: transparent;
  --_sign: var(--ui-muted);
  position: relative;
  isolation: isolate;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--ui-space-1) var(--ui-space-4);
  min-height: 2rem;
  padding: var(--ui-space-1) var(--ui-page-p, var(--ui-space-4));
  border-block-start: var(--ui-border-width) solid var(--ui-divider);
  /* The board of a Banner in a look that has one. The page passes under it: nothing shows through. */
  color-scheme: var(--ui-banner-scheme);
  background: linear-gradient(var(--ui-banner-ground), var(--ui-banner-ground)) var(--ui-bg);
  color: var(--ui-ink-2);
  font-size: var(--ui-text-sm);
  line-height: var(--ui-leading-tight);
  text-align: center;
}
.ui-connection__notice::before { content: ""; position: absolute; inset: 0; z-index: -1; background-color: var(--_tint); transition: background-color var(--ui-duration) var(--ui-ease); }
.ui-connection__notice[data-tone] { color: var(--ui-ink); }
.ui-connection__notice[data-tone="warning"] { --_tint: var(--ui-banner-warning); --_sign: var(--ui-warning-ink); }
.ui-connection__notice[data-tone="success"] { --_tint: color-mix(in srgb, var(--ui-success) 16%, transparent); --_sign: var(--ui-success-ink); }

/* One line where there is room, else what follows stands under the cause. */
.ui-connection__text { min-width: 0; display: flex; flex-wrap: wrap; align-items: baseline; justify-content: center; gap: 0.125rem var(--ui-space-2); margin: 0; }
.ui-connection__text > strong { font-weight: var(--ui-weight-semibold); }
.ui-connection__text > span { text-wrap: balance; }
.ui-connection__text > .ui-connection__failed { font-weight: var(--ui-weight-medium); }
.ui-connection__text .ui-icon { margin-inline-end: var(--ui-space-2); vertical-align: -0.2em; color: var(--_sign); }
/* Narrow, with a Button at the end, the words begin at the page's edge. */
@container (max-width: 30rem) { .ui-connection__text:not(:only-child) { flex: 1; justify-content: flex-start; text-align: start; } }
/* Quiet it is one line for as long as it lasts: what stands under the cause goes, what stands beside it stays. */
.ui-connection__notice:not([data-tone]) > .ui-connection__text { max-block-size: 1lh; overflow: clip; }
/* With letters so large that the cause itself needs two lines, it has them, and the Button stands under it. */
@container (max-width: 18rem) {
  .ui-connection__notice { flex-wrap: wrap; justify-content: flex-start; }
  .ui-connection__text:not(:only-child) { flex-basis: 100%; }
  .ui-connection__text .ui-icon { display: none; }
  .ui-connection__notice:not([data-tone]) > .ui-connection__text { max-block-size: none; & > span { display: none; } }
}

/* At the edge of the screen it clears the bar of the system there. */
.ui-connection__notice { padding-block-end: calc(var(--ui-space-1) + var(--_safe, env(safe-area-inset-bottom, 0px))); }
:global(.ui-app-shell:has(> .ui-app-shell__tabs) > .ui-app-shell__body > .ui-app-shell__banners > .ui-connection) { --_safe: 0px; transition: translate var(--ui-duration-slow) var(--ui-ease-out); }
/* What covers the tabs of a phone, a pane or the dock, ends above the line, and the line goes down to the edge of the screen. */
:global(.ui-app-shell:is([data-covered], :has(.ui-panes[data-covers~="in"])) > .ui-app-shell__body > .ui-app-shell__banners > .ui-connection) { --_safe: env(safe-area-inset-bottom, 0px); translate: 0 var(--ui-shell-tabs, 0px); }
/* Over such a pane (+ 3), whose shadow would lie on it. Over the dock AppShell lifts it. */
:global(.ui-app-shell:has(.ui-panes[data-covers~="in"]) .ui-connection) { z-index: calc(var(--ui-z-sticky) + 4); }

/* It comes from the edge it stands on, into the room it has already. */
.ui-connection-enter-active { transition: translate var(--ui-duration) var(--ui-ease-out), opacity var(--ui-duration) var(--ui-ease-out); }
.ui-connection-leave-active { transition: translate var(--ui-duration-fast) var(--ui-ease-out), opacity var(--ui-duration-fast) var(--ui-ease-out); }
.ui-connection-enter-from, .ui-connection-leave-to { translate: 0 calc(var(--ui-moves) * 100%); opacity: var(--ui-moves); }

@media print { .ui-connection { display: none; } }
</style>
