<script setup lang="ts">
// ConnectionBanner: says what keeps the page from its server and what still works (D34), over
// useLiveStatus(). A notice under the top bar that lies over the page and never moves it: nothing for
// the first moment, then the whole sentence once, then a small sign for as long as it lasts, and
// a word when it is over. A cause that needs the person (the session, the version) stays as it is.
import { computed, onBeforeUnmount, ref, watch, type MaybeRefOrGetter } from 'vue'
import { useI18n } from 'vue-i18n'
import type { LiveConnection } from '@/api/runtime'
import { useLiveStatus } from '@/api/vue'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import { formatTime } from '../../format'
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

const title = computed(() => cause.value && t({ offline: 'ui.connectionOffline', server: 'ui.connectionServer', session: 'ui.connectionSession', version: 'ui.connectionVersion' }[cause.value]))
const text = computed(() => {
  if (!cause.value) return ''
  const still = t({ offline: 'ui.connectionOfflineStill', server: 'ui.connectionServerStill', session: 'ui.connectionSessionStill', version: 'ui.connectionVersionStill' }[cause.value])
  if (asks.value) return still
  return [since.value && t('ui.connectionSince', { time: formatTime(since.value, locale.value) }), props.still ?? still].filter(Boolean).join(' ')
})
const icon = computed(() => ({ offline: 'wifi-off', server: 'loader-circle', session: 'lock', version: 'refresh-cw' } as const)[cause.value ?? 'offline'])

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
/** The sign was pressed and is gone: the keyboard goes on at the sentence. */
function onEnter(notice: Element): void {
  if (document.activeElement === document.body && pressed) (notice as HTMLElement).focus({ preventScroll: true })
  pressed = false
}
let pressed = false
watch(cause, () => { failed.value = false; open() }, { flush: 'sync' })
onBeforeUnmount(() => clearTimeout(timer))

const busy = ref(false)
const failed = ref(false)
async function run(): Promise<void> {
  if (!props.reconnect) return location.reload()
  busy.value = true
  failed.value = false
  try { await props.reconnect() } catch { failed.value = true } finally { busy.value = false }
}
const word = computed(() => cause.value === 'session' ? t('ui.signIn') : cause.value === 'version' ? t('ui.reload') : t('ui.connectionTry'))
</script>

<template>
  <div class="ui-connection">
    <!-- Said once per cause, whatever is shown of it. -->
    <p class="ui-visually-hidden" :role="asks ? 'alert' : 'status'">{{ isBack ? t('ui.connectionBack') : cause ? `${title}. ${text}` : '' }}</p>
    <Transition name="ui-connection" mode="out-in" @after-enter="onEnter">
      <div v-if="isBack" key="back" class="ui-connection__notice" data-small data-tone="success" aria-hidden="true"><Icon name="check" size="sm" />{{ t('ui.connectionBack') }}</div>
      <button v-else-if="cause && small" key="small" type="button" class="ui-connection__notice" data-small aria-expanded="false" @click="pressed = true; open()">
        <Icon :name="icon" size="sm" :busy="cause === 'server'" />{{ cause === 'offline' ? t('ui.offline') : t('ui.reconnecting') }}
      </button>
      <div v-else-if="cause" :key="cause" class="ui-connection__notice" tabindex="-1" @pointerenter="held = true" @pointerleave="held = false" @focusin="held = true" @focusout="held = false">
        <Icon :name="icon" :busy="cause === 'server'" class="ui-connection__icon" />
        <div class="ui-connection__text">
          <strong>{{ title }}</strong>
          <p>{{ failed ? t('ui.connectionTryFailed') : text }}</p>
        </div>
        <Button v-if="asks || reconnect" size="sm" :variant="asks ? 'primary' : 'secondary'" data-action="reconnect" :loading="busy" @click="run">{{ word }}</Button>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
/* A place of no height under what sticks at the top: the notice hangs over the page from there. */
.ui-connection { container-type: inline-size; position: sticky; top: var(--ui-sticky-top); z-index: calc(var(--ui-z-sticky) + 2); height: 0; display: flex; justify-content: center; align-items: flex-start; pointer-events: none; }
.ui-connection__notice {
  display: flex;
  align-items: center;
  gap: var(--ui-space-3);
  max-width: min(36rem, 100% - 2 * var(--ui-space-3));
  margin-block-start: var(--ui-space-2);
  padding: var(--ui-space-3) var(--ui-space-4);
  border: var(--ui-border-width) solid var(--ui-raised-line);
  border-radius: var(--ui-radius-card);
  background: var(--ui-raised);
  box-shadow: var(--ui-shadow-lg);
  color: var(--ui-ink);
  font-size: var(--ui-text-sm);
  line-height: var(--ui-leading-tight);
  text-align: start;
  pointer-events: auto;
}
.ui-connection__icon { align-self: flex-start; color: var(--ui-muted); }
.ui-connection__text { min-width: 0; flex: 1; }
.ui-connection__text > strong { font-weight: var(--ui-weight-semibold); }
.ui-connection__text > p { margin: var(--ui-space-1) 0 0; color: var(--ui-ink-2); text-wrap: pretty; }
/* Narrow: a long word on the Button goes under the sentence before it presses it into a column. */
@container (max-width: 30rem) {
  .ui-connection__notice { flex-wrap: wrap; justify-content: flex-end; }
  .ui-connection__text { flex-basis: min(10rem, 100% - 2rem); }
}

/* The sign may stay for an hour: it sits across the lower edge of the top bar and leaves the page's title
   free. Where nothing sticks at the top it stands just under the edge. */
.ui-connection__notice[data-small] { margin-block-start: clamp(-0.875rem, calc(0.25rem - var(--ui-sticky-top)), 0.25rem); gap: var(--ui-space-2); min-height: 1.75rem; padding: 0 var(--ui-space-3); border-radius: var(--ui-radius-pill); box-shadow: var(--ui-shadow-md); }
button.ui-connection__notice { position: relative; }
/* A finger's reach around the small one. */
@media (pointer: coarse) { button.ui-connection__notice::after { content: ""; position: absolute; inset: calc((1.75rem - var(--ui-touch-min)) / 2) 0; } }
@media (hover: hover) { button.ui-connection__notice:hover { background: var(--ui-surface-2); } }
.ui-connection__notice[data-tone="success"] > :first-child { color: var(--ui-success-ink); }

.ui-connection-enter-active { transition: translate var(--ui-duration) var(--ui-ease-out), opacity var(--ui-duration) var(--ui-ease-out); }
.ui-connection-leave-active { transition: translate var(--ui-duration-fast) var(--ui-ease-out), opacity var(--ui-duration-fast) var(--ui-ease-out); }
.ui-connection-enter-from, .ui-connection-leave-to { translate: 0 calc(-1 * var(--ui-travel)); opacity: 0; }

</style>
