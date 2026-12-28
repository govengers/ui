<script setup lang="ts">
// UpdateHint: a newer build is on the server. A small Button in the top bar says so and moves nothing;
// behind it stands which version, and what a reload would lose on this page. The version is pushed over
// livewire (`latest`) or asked for (`check`): in an interval, when the tab is seen again and when the
// socket reconnects, for a deploy restarts the server. It never reloads under somebody's hands.
import { computed, inject, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch, type MaybeRefOrGetter } from 'vue'
import { useI18n } from 'vue-i18n'
import { routerKey } from 'vue-router'
import type { LiveConnection } from '@/api/runtime'
import { useLiveStatus } from '@/api/vue'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import Popover from '../../Popover/Popover.vue'
import { compareVersions, plainVersion } from '../../releases'
import { handFocusOn } from '../../focus'
import { createVersionCheck, outdated, versioned } from './updateHint'
import { load, sameLoss, useUnsaved, type Loss } from './unsaved'

const props = withDefaults(defineProps<{
  /** The bundle's version, import.meta.env.VITE_APP_VERSION. */
  version: string
  /** The server's version as a live read pushes it (e.g. a field of the me object). */
  latest?: string | null | undefined
  /** Asks the server for its version: a version endpoint or a livewire read. */
  check?: (() => Promise<string | null | undefined>) | undefined
  /** How often `check` runs while the tab is visible, in ms. */
  interval?: number | undefined
  /** What only this application knows to be unsaved, a drawing for one. Guarded forms, uploads and typed text are known. */
  unsaved?: (() => boolean) | undefined
  /** Loads the new version by itself with the next page the person opens, if nothing would be lost. */
  withNextPage?: boolean | undefined
  /** Loads the page anew; with an address, that one. When it throws or rejects, the page is still here and the Button works again. */
  reload?: ((href?: string) => unknown) | undefined
  /** The connection whose reconnects trigger a check; the provided pair's by default. */
  connection?: MaybeRefOrGetter<LiveConnection> | undefined
}>(), { interval: 15 * 60_000 })

const { t } = useI18n()
const server = ref<string>()
const shown = computed(() => outdated(props.version, server.value))
watch(() => props.latest, (value) => { if (value) server.value = value }, { immediate: true })

/** What was known when the server was asked. One question answers everybody who comes while it is on its way. */
let before: string | undefined
const asking = (): Promise<string | null | undefined> => {
  before = server.value
  return props.check!()
}
const versions = props.check && versioned(props.version) ? createVersionCheck(asking, Math.min(60_000, props.interval / 2)) : undefined
async function run(): Promise<void> {
  const version = await versions?.run()
  // One that was pushed meanwhile is the newer word.
  if (version && server.value === before) server.value = before = version
}

// A socket that opens again after it had been open: the server may have been redeployed.
const status = useLiveStatus(props.connection)
let wasOpen = status.value === 'open'
watch(status, (value) => {
  if (value === 'open' && wasOpen) void run()
  if (value === 'open') wasOpen = true
})

function onVisibility(): void {
  if (document.visibilityState === 'visible') void run()
}
let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  if (!versions) return
  timer = setInterval(() => { if (document.visibilityState === 'visible') void run() }, props.interval)
  document.addEventListener('visibilitychange', onVisibility)
})
onBeforeUnmount(() => {
  clearInterval(timer)
  versions?.stop()
  document.removeEventListener('visibilitychange', onVisibility)
})

/** Numbers only where both sides have them: a commit says nothing to a person. */
const numbers = computed(() => {
  const [mine, theirs] = [plainVersion(props.version), plainVersion(server.value)]
  // Two builds of one number: the number says nothing either.
  return mine && theirs && mine !== theirs ? { mine, theirs, back: compareVersions(theirs, mine) < 0 } : undefined
})
const title = computed(() => (numbers.value ? t(numbers.value.back ? 'ui.updateBack' : 'ui.updateVersion', { version: numbers.value.theirs }) : t('ui.updateReady')))

const { loss: lossOf, allow } = useUnsaved(() => props.unsaved?.() ?? false)
const loss = shallowRef<Loss>()
const warning = computed(() => {
  if (!loss.value) return undefined
  const { page, typed: field, others: { length: others } = [] } = loss.value
  const typed = field === undefined ? '' : field === true ? t('ui.updateTyped') : others > 0 ? t('ui.updateTypedMore', { field, n: others }, others) : t('ui.updateTypedIn', { field })
  return [page && t('ui.updateUnsaved'), typed].filter(Boolean).join(' ')
})

const popover = useTemplateRef<InstanceType<typeof Popover>>('popover')
/** The page is asked first: the panel opens with the focus on its first Button, and that has to be the way back by then. */
async function open(toggle: () => void): Promise<void> {
  loss.value = lossOf()
  failed.value = false
  await nextTick()
  toggle()
}
/** Back to what is not saved, where the person can save it. Not to one that is out of sight, behind another tab. */
const way = computed(() => (loss.value?.field?.checkVisibility?.() ?? true ? loss.value?.field : undefined))
async function goThere(): Promise<void> {
  const field = way.value
  popover.value?.close()
  await nextTick()
  field?.scrollIntoView({ block: 'center' })
  field?.focus({ preventScroll: true })
}

const loading = ref(false)
/** The last try came back with a no. */
const failed = ref(false)
const safe = useTemplateRef<InstanceType<typeof Button>>('safe')
let given: ReturnType<typeof setTimeout> | undefined
/** The page is still here: the browser did not go, or the version is taken over without it. */
function stay(): void {
  clearTimeout(given)
  allow(false)
  loading.value = false
}
watch(shown, stay)
// It goes while somebody is in its panel: the focus goes on to the Button beside it.
const root = useTemplateRef<HTMLElement>('root')
watch(shown, async (is) => {
  const on = is ? undefined : handFocusOn(root.value?.firstElementChild)
  await nextTick()
  on?.()
})
onBeforeUnmount(stay)
async function reload(): Promise<void> {
  const now = lossOf()
  // Something else came to be unsaved while this stood open: it is said before it is done.
  if (now && !sameLoss(now, loss.value)) {
    loss.value = now
    await nextTick()
    // A second Enter would be the yes to a question nobody has read.
    return void (safe.value?.$el as HTMLElement | undefined)?.focus()
  }
  failed.value = false
  loading.value = true
  allow(true)
  try {
    // One of the application may take its time. Once it has asked the browser, ten seconds without another page mean that it stays.
    await (props.reload ?? load)()
    given = setTimeout(stay, 10_000)
  } catch {
    stay()
    failed.value = true
  }
}

// The next page is loaded from the server instead of from the old build, while there is one. Once per version: a server
// that still hands out the old page would be asked with every page otherwise.
const tried = 'ui.update.tried'
const router = inject(routerKey, undefined)
const stop = router?.beforeResolve(async (to, from) => {
  if (!props.withNextPage || !shown.value || to.path === from.path || !['open', 'idle'].includes(status.value) || lossOf()) return true
  try {
    if (sessionStorage.getItem(tried) === server.value) return true
    sessionStorage.setItem(tried, server.value!)
    await (props.reload ?? load)(router.resolve(to).href)
    return false
  } catch {
    // Nothing to remember the try with, or it failed: the page opens as ever.
    return true
  }
})
onBeforeUnmount(() => stop?.())
</script>

<template>
  <div ref="root" class="ui-update-hint">
    <Popover v-if="shown" ref="popover" align="end" :title="title">
      <template #trigger="{ toggle, expanded }">
        <Button variant="ghost" class="ui-update-hint__button" :aria-label="t('ui.update')" v-bind="expanded" @click="open(toggle)"><template #icon><Icon name="refresh-cw" /></template>{{ t('ui.update') }}</Button>
      </template>
      <div class="ui-update-hint__words">
        <p>{{ numbers ? t('ui.updateFrom', { version: numbers.mine }) : t('ui.updateHow') }}</p>
        <p v-if="warning" class="ui-update-hint__loss" role="alert"><Icon name="triangle-exclamation-point" size="sm" /><span>{{ warning }}</span></p>
        <p v-if="failed" class="ui-update-hint__loss" role="alert"><Icon name="triangle-exclamation-point" size="sm" /><span>{{ t('ui.updateFailed') }}</span></p>
      </div>
      <template #actions>
        <!-- The first one gets the focus: what a second Enter does must lose nothing. -->
        <Button v-if="loss" ref="safe" variant="primary" @click="goThere">{{ t(way ? 'ui.updateGoTo' : 'ui.updateStay') }}</Button>
        <Button :variant="loss ? 'danger-quiet' : 'primary'" data-action="reload" :loading="loading" @click="reload">{{ t(loss ? 'ui.updateAnyway' : 'ui.reload') }}</Button>
      </template>
    </Popover>
    <p class="ui-visually-hidden" role="status">{{ shown ? title : '' }}</p>
  </div>
</template>

<style scoped>
.ui-update-hint { display: contents; }
.ui-update-hint__words { display: flex; flex-direction: column; gap: var(--ui-space-3); font-size: var(--ui-text-sm); }
.ui-update-hint__words > :first-child { color: var(--ui-ink-2); }
.ui-update-hint__loss { display: flex; gap: var(--ui-space-2); }
.ui-update-hint__loss > span { min-width: 0; overflow-wrap: anywhere; }
.ui-update-hint__loss > .ui-icon { flex: none; margin-block-start: calc((1lh - var(--ui-icon-sm)) / 2); color: var(--ui-warning-ink); }
/* It comes once, and nothing else on the page does. */
.ui-update-hint__button { animation: ui-update-hint-in var(--ui-duration) var(--ui-ease-out) backwards; }
@keyframes ui-update-hint-in { from { opacity: 0; } }
/* A phone's bar has room for the sign only; its name stays. */
@media (max-width: 48rem) {
  .ui-update-hint__button { padding: 0; }
  /* Two arrows alone say "once more"; the dot says that there is something. */
  .ui-update-hint__button::after { content: ""; position: absolute; inset-block-start: calc(50% - var(--ui-icon-md) / 2 - 0.3125rem); inset-inline-start: calc(50% + var(--ui-icon-md) / 2 - 0.125rem); width: 0.5rem; height: 0.5rem; border-radius: var(--ui-radius-pill); background: var(--ui-accent); }
  .ui-update-hint__button :deep(.ui-button__label) { display: none; }
}
@media (max-width: 48rem) and (forced-colors: active) { .ui-update-hint__button::after { forced-color-adjust: none; background: Highlight; } }
</style>
