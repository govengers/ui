<script setup lang="ts">
// ConnectionBanner: says what keeps the page from its server and what still works (D34), over
// useLiveStatus(). A notice that hangs over the top bar and never moves the page: nothing for the first
// moment, then the whole sentence once, then a small sign for as long as it lasts, and a word when it
// is over. What needs the person (the session, the version) stays until it is solved or closed.
import { computed, onBeforeUnmount, ref, watch, type MaybeRefOrGetter } from 'vue'
import { useI18n } from 'vue-i18n'
import type { LiveConnection } from '@/api/runtime'
import { useLiveStatus } from '@/api/vue'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import { formatDateTime, formatTime } from '../../format'
import { useNow } from '../../now'
import { useConnection, type Cause } from './connection'

const props = defineProps<{
  /** The connection to watch; the provided pair's by default. Read once. */
  connection?: MaybeRefOrGetter<LiveConnection> | undefined
  /** Tries again: a new pair, a sign-in. Reloads the page by default. A promise keeps the Button busy, a refused one is said. */
  reconnect?: (() => unknown) | undefined
  /** The server speaks a newer version than this page can. */
  outdated?: boolean | undefined
  /** What still works in this application, in place of the general sentence. */
  still?: string | undefined
  /** Shows this instead of the live state; docs and previews only. */
  force?: Cause | 'back' | undefined
}>()
const { t, locale } = useI18n()

const { cause: found, since, back } = useConnection(useLiveStatus(props.connection), () => props.outdated)
const cause = computed(() => props.force === 'back' ? undefined : props.force ?? found.value)
const isBack = computed(() => props.force === 'back' || (back.value && !cause.value))
/** What only the person can solve. */
const asks = computed(() => cause.value === 'session' || cause.value === 'version')

/** A laptop that is opened in the morning lost its server yesterday. */
const today = useNow('minute', () => !!cause.value)
const time = computed(() => {
  const from = since.value ?? (props.force && today.value)
  if (!from) return undefined
  return from.toDateString() === today.value.toDateString() ? formatTime(from, locale.value) : formatDateTime(from, locale.value, { weekday: 'short', hour: 'numeric', minute: '2-digit' })
})
const title = computed(() => {
  if (cause.value === 'offline') return time.value ? t('ui.connectionOfflineSince', { time: time.value }) : t('ui.connectionOffline')
  if (cause.value === 'server') return time.value ? t('ui.connectionServerSince', { time: time.value }) : t('ui.connectionServer')
  return cause.value && t(cause.value === 'session' ? 'ui.connectionSession' : 'ui.connectionVersion')
})
const text = computed(() => {
  if (asks.value) return t(cause.value === 'session' ? 'ui.connectionSessionStill' : 'ui.connectionVersionStill')
  return props.still ?? t('ui.connectionStill')
})
const icon = computed(() => ({ offline: 'wifi-off', server: 'loader-circle', session: 'lock', version: 'refresh-cw' } as const)[cause.value ?? 'offline'])
const sign = computed(() => t({ offline: 'ui.offline', server: 'ui.reconnecting', session: 'ui.connectionSignedOut', version: 'ui.connectionOutdated' }[cause.value ?? 'offline']))
const word = computed(() => cause.value === 'session' ? t('ui.signIn') : cause.value === 'version' ? t('ui.reload') : t('ui.connectionTry'))

// ---- the whole sentence once, then the sign ----
const small = ref(false)
const held = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined
function shrinkSoon(): void {
  clearTimeout(timer)
  if (cause.value && !asks.value && !props.force) timer = setTimeout(() => { if (held.value) shrinkSoon(); else small.value = true }, 8000)
}
function open(): void {
  small.value = false
  shrinkSoon()
}
function shut(): void {
  clearTimeout(timer)
  held.value = false
  small.value = true
}
watch(cause, () => { failed.value = false; held.value = false; open() }, { flush: 'sync' })
onBeforeUnmount(() => clearTimeout(timer))

// What had the keyboard goes with the notice: it goes on at what comes, and when all is well, on the page.
const root = ref<HTMLElement | null>(null)
let focused = false
const onLeave = (notice: Element): void => { focused = notice.contains(document.activeElement) }
function onEnter(notice: Element): void {
  if (focused && document.activeElement === document.body) (isBack.value ? (root.value?.closest('.ui-app-shell') ?? document).querySelector<HTMLElement>('main') : notice as HTMLElement)?.focus({ preventScroll: true })
  focused = false
}

const busy = ref(false)
const failed = ref(false)
async function run(): Promise<void> {
  if (!props.reconnect) return location.reload()
  busy.value = true
  failed.value = false
  try { await props.reconnect() } catch { failed.value = true } finally { busy.value = false }
}
</script>

<template>
  <div ref="root" class="ui-connection" data-sticks>
    <!-- Said once per cause, whatever is shown of it. -->
    <p class="ui-visually-hidden" :role="asks ? 'alert' : 'status'">{{ isBack ? t('ui.connectionBack') : cause ? `${title}. ${text}` : '' }}</p>
    <div class="ui-connection__place">
      <Transition name="ui-connection" mode="out-in" @before-leave="onLeave" @after-enter="onEnter">
        <div v-if="isBack" key="back" class="ui-connection__notice" data-small data-tone="success" aria-hidden="true"><Icon name="check" size="sm" />{{ t('ui.connectionBack') }}</div>
        <button v-else-if="cause && small" key="small" type="button" class="ui-connection__notice" data-small aria-expanded="false" @click="open"><Icon :name="icon" size="sm" :busy="cause === 'server'" />{{ sign }}</button>
        <div v-else-if="cause" :key="cause" class="ui-connection__notice" tabindex="-1" @pointerenter="held = true" @pointerleave="held = false" @focusin="held = true" @focusout="held = false" @keydown.esc.stop="shut">
          <Icon :name="icon" :busy="cause === 'server'" class="ui-connection__icon" />
          <p class="ui-connection__text"><strong>{{ title }}</strong> <span>{{ failed ? t('ui.connectionTryFailed') : text }}</span></p>
          <Button v-if="asks || reconnect" size="sm" :variant="asks ? 'primary' : 'secondary'" data-action="reconnect" :loading="busy" @click="run">{{ word }}</Button>
          <Button size="sm" variant="ghost" class="ui-connection__close" :label="t('ui.close')" @click="shut"><template #icon><Icon name="x" size="sm" /></template></Button>
        </div>
      </Transition>
    </div>
  </div>
</template>

<style scoped>
/* The page's title and its main action begin at the page's margin. The place ends just above them and
   goes up over the top bar to the edge of the screen: the notice stands on its end, and one that is
   taller starts at the top. The box itself has no height, so nothing moves. */
.ui-connection { --_top: var(--ui-sticky-top, 0px); position: sticky; top: var(--_top); z-index: calc(var(--ui-z-sticky) + 2); height: 0; pointer-events: none; }
.ui-connection__place {
  position: absolute;
  inset-inline: 0;
  top: calc(-1 * var(--_top));
  height: calc(var(--_top) + var(--ui-page-p) - var(--ui-space-1));
  display: flex;
  align-items: safe flex-end;
  justify-content: center;
}
.ui-connection__notice {
  display: flex;
  align-items: center;
  gap: var(--ui-space-3);
  max-width: min(44rem, 100% - 2 * var(--ui-space-3));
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
.ui-connection__text > span { color: var(--ui-ink-2); }
.ui-connection__close { margin-inline-start: calc(-1 * var(--ui-space-2)); }

/* The sign may stay for an hour: it sits across the lower edge of the top bar. */
.ui-connection__notice[data-small] { margin-block-end: calc(var(--ui-page-p) - var(--ui-space-1) - 0.875rem); gap: var(--ui-space-2); min-height: 1.75rem; padding: 0 var(--ui-space-3); border-radius: var(--ui-radius-pill); }
button.ui-connection__notice { position: relative; }
/* A finger's reach around the small one. */
@media (pointer: coarse) { button.ui-connection__notice::after { content: ""; position: absolute; inset: calc((1.75rem - var(--ui-touch-min)) / 2) 0; } }
@media (hover: hover) { button.ui-connection__notice:hover { background: var(--ui-surface-2); } }
.ui-connection__notice[data-tone="success"] > :first-child { color: var(--ui-success-ink); }

.ui-connection-enter-active { transition: translate var(--ui-duration) var(--ui-ease-out), opacity var(--ui-duration) var(--ui-ease-out); }
.ui-connection-leave-active { transition: translate var(--ui-duration-fast) var(--ui-ease-out), opacity var(--ui-duration-fast) var(--ui-ease-out); }
.ui-connection-enter-from, .ui-connection-leave-to { translate: 0 calc(-1 * var(--ui-travel)); opacity: 0; }
</style>
