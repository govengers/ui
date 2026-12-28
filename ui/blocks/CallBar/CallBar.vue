<script setup lang="ts">
// CallBar: something that keeps running while the view changes: a talk, a time that is taken, an agent
// at work. Who or what, how long, two or three controls, one way back to it and one way to end it. It
// stands in the frame of the application, not in a page, and rises when it starts.
import { computed, getCurrentInstance, nextTick, onBeforeUnmount, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import type { IconName } from '../../Icon/icons'
import { rememberFocus } from '../../focus'
import { formatSpan } from '../../format'
import { useNow } from '../../now'

const props = withDefaults(defineProps<{
  /** Who or what: "Seun Adeyi", "Window frames, second coat". */
  title: string
  /** The bar's accessible name: "Call with Seun Adeyi". */
  label: string
  /** Since when, as ISO: the time runs from here, whatever view was open meanwhile. */
  startedAt?: string | undefined
  /** starting: it rings, no time yet. running. held: the time stands still. lost: the line is down and comes back. ended: how long it took, until the bar goes. */
  state?: 'starting' | 'running' | 'held' | 'lost' | 'ended' | undefined
  /** Until when, for `held`, `lost` and `ended`: the time that stands there. */
  until?: string | undefined
  /** One short line while it runs: "Petra is speaking", "Step 2 of 5". The other states say their own. */
  note?: string | undefined
  /** What `held` is called here: "Paused" for a time that is taken. */
  heldLabel?: string | undefined
  /** Somebody speaks: three small bars move. The `note` says who. */
  speaking?: boolean | undefined
  icon?: IconName | undefined
  /** What ends it: "Leave", "Stop the time". */
  endLabel?: string | undefined
  endIcon?: IconName | undefined
  /** The names of the calls, for the agent. */
  actions?: { mute?: string; end?: string } | undefined
}>(), { state: 'running', icon: 'headphones', endIcon: 'phone-off' })
/** Whether the reader is not heard; without a value there is no such button. */
const muted = defineModel<boolean | undefined>('muted', { default: undefined })
const emit = defineEmits<{ open: []; end: [] }>()
defineSlots<{ lead?: () => unknown; controls?: () => unknown }>()

const { t } = useI18n()
const runs = computed(() => props.state === 'running')
const now = useNow('second', runs)
const span = computed(() => {
  if (!props.startedAt || props.state === 'starting') return undefined
  const end = runs.value || !props.until ? now.value.getTime() : Date.parse(props.until)
  return Math.max(0, Math.floor((end - Date.parse(props.startedAt)) / 1000))
})
/** 2:14, 1:02:14: a clock that runs, not a duration to read. */
const clock = computed(() => {
  if (span.value === undefined) return ''
  const [hours, minutes, seconds] = [Math.floor(span.value / 3600), Math.floor((span.value % 3600) / 60), span.value % 60]
  return [...(hours ? [String(hours), String(minutes).padStart(2, '0')] : [String(minutes)]), String(seconds).padStart(2, '0')].join(':')
})
const line = computed(() => ({ starting: t('ui.callStarting'), running: props.note ?? '', held: props.heldLabel ?? t('ui.callHeld'), lost: t('ui.callLost'), ended: t('ui.callEnded') })[props.state])

/** Without anybody who listens the name leads nowhere, and is no Button. */
const instance = getCurrentInstance()
const leads = (): boolean => instance?.vnode.props?.['onOpen'] !== undefined

/** That it goes on is said, too: whoever heard "Reconnecting" waits for it. */
const back = ref('')
watch(() => props.state, (now, before) => {
  back.value = now !== 'running' || before === 'starting' ? '' : t(before === 'lost' ? 'ui.callBack' : 'ui.callGoesOn')
})

// The Button that ended it goes, and a moment later the bar: the focus goes on to what is left.
const id = useId()
const controls = ref<HTMLElement | null>(null)
const name = ref<HTMLElement | null>(null)
const bar = ref<HTMLElement | null>(null)
watch(() => props.state, (state) => {
  if (state === 'ended' && controls.value?.contains(document.activeElement)) void nextTick(() => name.value?.focus())
})
onBeforeUnmount(() => {
  if (bar.value?.contains(document.activeElement)) void nextTick(rememberFocus())
})
</script>

<template>
  <Transition name="ui-call-bar" appear>
    <section ref="bar" class="ui-call-bar" :aria-label="label" :data-state="state">
      <!-- The second line is its description, read when one comes here: a name that changes every second is no name. -->
      <component
        :is="leads() ? 'button' : 'div'" ref="name" :type="leads() ? 'button' : undefined" :tabindex="leads() ? undefined : -1" class="ui-call-bar__open"
        :aria-label="leads() ? title : undefined" :aria-describedby="leads() && (line || clock) ? id : undefined" v-on="leads() ? { click: () => emit('open') } : {}"
      >
        <span class="ui-call-bar__lead" :data-speaking="(speaking && runs) || undefined">
          <span v-if="speaking && runs" class="ui-call-bar__voice" aria-hidden="true"><span /><span /><span /></span>
          <slot v-else name="lead"><Icon :name="icon" /></slot>
        </span>
        <span class="ui-call-bar__text">
          <span class="ui-call-bar__title">{{ title }}</span>
          <span v-if="line || clock" :id="id" class="ui-call-bar__second">
            <time v-if="clock" class="ui-call-bar__time" :datetime="`PT${span}S`" :aria-label="formatSpan(span!)">{{ clock }}</time>
            <span v-if="line" class="ui-call-bar__note">{{ line }}</span>
          </span>
        </span>
      </component>
      <div v-if="state !== 'ended'" ref="controls" class="ui-call-bar__controls">
        <slot name="controls" />
        <Button v-if="muted !== undefined" size="sm" variant="ghost" class="ui-call-bar__mute" :label="muted ? t('ui.callUnmute') : t('ui.callMute')" :data-muted="muted || undefined" :data-action="actions?.mute" @click="muted = !muted"><template #icon><Icon :name="muted ? 'mic-off' : 'mic'" /></template></Button>
        <!-- Red is the sign for hanging up, everywhere; stopping a clock is nothing to warn of. -->
        <Button size="sm" class="ui-call-bar__end" :variant="endIcon === 'phone-off' ? 'danger' : 'secondary'" :label="endLabel ?? t('ui.callLeave')" :data-action="actions?.end" @click="emit('end')"><template #icon><Icon :name="endIcon" /></template></Button>
      </div>
      <!-- What changes is said once; the time never is. -->
      <p class="ui-visually-hidden" role="status">{{ state === 'running' ? back : line }}</p>
    </section>
  </Transition>
</template>

<style scoped>
/* It brings its own ground: in the navFooter of AppShell it takes the inks of the page back. */
.ui-call-bar { --ui-button-ghost-ink: initial; --_muted: var(--ui-page-muted, var(--ui-muted)); display: flex; align-items: center; gap: var(--ui-space-1); min-width: 0; padding: var(--ui-space-1); border: var(--ui-border-width) solid var(--ui-raised-line); border-radius: var(--ui-radius-card); background: var(--ui-raised); color: var(--ui-ink); container: ui-call-bar / inline-size; }
.ui-call-bar__open { flex: 1; min-width: 0; min-height: var(--ui-control-h); display: flex; align-items: center; gap: var(--ui-space-2); padding: 0 var(--ui-space-2); border: 0; border-radius: max(0px, calc(var(--ui-radius-card) - var(--ui-space-1))); background: none; color: inherit; text-align: start; }
@media (hover: hover) {
  button.ui-call-bar__open:hover { background: var(--ui-surface-2); }
}
.ui-call-bar__open:focus-visible { outline-offset: calc(var(--ui-border-width) * -2); }
.ui-call-bar__lead { flex: none; display: grid; place-items: center; min-width: var(--ui-icon-md); color: var(--ui-success); }
.ui-call-bar:is([data-state="starting"], [data-state="held"], [data-state="ended"]) .ui-call-bar__lead { color: var(--_muted); }
.ui-call-bar[data-state="lost"] .ui-call-bar__lead { color: var(--ui-warning); }
.ui-call-bar__text { flex: 1; min-width: 0; display: flex; flex-direction: column; line-height: var(--ui-leading-tight); }
.ui-call-bar__note { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
/* A long name takes a second line before it is cut. */
.ui-call-bar__title { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow-wrap: anywhere; font-size: var(--ui-text-sm); font-weight: var(--ui-weight-medium); }
.ui-call-bar__second { display: flex; gap: var(--ui-space-2); min-width: 0; font-size: var(--ui-text-xs); color: var(--_muted); }
.ui-call-bar__time { flex: none; }
.ui-call-bar[data-state="running"] .ui-call-bar__time { color: var(--ui-ink); }
.ui-call-bar__controls { flex: none; display: flex; gap: var(--ui-space-1); }
/* A full square: an empty one in a ring is a target at this size. */
.ui-call-bar__end :deep(.ui-icon > rect) { fill: currentColor; }
.ui-call-bar__mute[data-muted].ui-button { background: var(--ui-warning-soft); color: var(--ui-on-warning-soft); }

.ui-call-bar__voice { display: inline-flex; align-items: center; gap: 2px; height: var(--ui-icon-sm); }
.ui-call-bar__voice > span { width: 0.2rem; height: 100%; border-radius: var(--ui-radius-pill); background: currentColor; scale: 1 0.35; }
.ui-call-bar__voice > span:nth-child(2) { scale: 1 0.8; }
@media (prefers-reduced-motion: no-preference) {
  .ui-call-bar__voice > span { animation: ui-call-bar-voice 0.9s var(--ui-ease) infinite alternate; }
  .ui-call-bar__voice > span:nth-child(2) { animation-duration: 0.7s; }
  .ui-call-bar__voice > span:nth-child(3) { animation-duration: 1.1s; }
}
@media (forced-colors: active) {
  .ui-call-bar__voice > span { background: CanvasText; }
}
@keyframes ui-call-bar-voice { from { scale: 1 0.25; } to { scale: 1 1; } }

.ui-call-bar-enter-active { transition: translate var(--ui-duration) var(--ui-ease-out), opacity var(--ui-duration) var(--ui-ease-out); }
.ui-call-bar-enter-from { opacity: 0; translate: 0 calc(var(--ui-moves) * 100%); }

/* In a narrow column the name keeps its room. Who speaks can be seen elsewhere; that the line is down cannot, and takes the place of the time. */
@container ui-call-bar (width < 13rem) {
  .ui-call-bar__title { -webkit-line-clamp: 3; }
  .ui-call-bar__lead, .ui-call-bar[data-state="running"] .ui-call-bar__note, .ui-call-bar[data-state="lost"] .ui-call-bar__time { display: none; }
}
</style>
