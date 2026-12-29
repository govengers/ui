<script setup lang="ts">
// JobProgress: work that goes on in the background (D29), a job of govengers/jobs: what it is, how far it
// has come and how long still, why it failed, and the way to its result. A panel for the one somebody
// waits for, a row in a list of them (`inline`). It says nothing it was not told: no share without a
// report, no rest of time before there is something to reckon with. How it is read: useJob.ts.
import { computed, onBeforeUnmount, onMounted, ref, useSlots, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { RouteLocationRaw } from 'vue-router'
import Badge from '../../Badge/Badge.vue'
import Banner from '../../Banner/Banner.vue'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import ProgressBar from '../../ProgressBar/ProgressBar.vue'
import Skeleton from '../../Skeleton/Skeleton.vue'
import { useKeptFocus } from '../../focus'
import { formatDateTime, formatPercent, formatSpan, formatTime } from '../../format'
import { useNow } from '../../now'
import { useSteady } from '../../steady'
import { sayEnd } from './aloud'
import { actionsOf, errorClassKey, finished, inView, remaining, shareOf, show, silence, wordsOf, type JobLike } from './job'
import { useJob, type JobCall, type JobRead } from './useJob'

const props = withDefaults(defineProps<{
  /** The job item read, e.g. live['jobs.item']; with `job` it is read once for the result. */
  target?: JobRead | undefined
  id?: string | undefined
  /** A job the page already reads: shown as it is, no subscription. Wins over target. */
  job?: JobLike | undefined
  /** What it does, with the name of the thing: "Revenue by customer, November". Its `kind` in words is only a stopgap. */
  title?: string | ((job: JobLike) => string) | undefined
  /** Where a succeeded job's result is shown, from its result; none hides "Open result". */
  resultRoute?: ((result: unknown, job: JobLike) => RouteLocationRaw | undefined) | undefined
  resultLabel?: string | undefined
  /** What came out, in a few words: "471 of 476 rows, 5 skipped". With `warning` it is not all as it should be. */
  outcome?: ((result: unknown, job: JobLike) => string | { text: string; warning: true } | undefined) | undefined
  /** The cancel mutation, e.g. calls.cancelJob, or a function; none hides Cancel. */
  cancel?: JobCall | undefined
  /** The retry mutation, e.g. calls.retryJob, or a function; none hides Run again. */
  retry?: JobCall | undefined
  /** `inline`: a row, for a list. */
  variant?: 'default' | 'inline'
}>(), { variant: 'default' })
const emit = defineEmits<{
  /** Its run is over, once per run. `live` is false when it was over before anybody looked. */
  done: [job: JobLike, live: boolean]
}>()
defineSlots<{
  /** Under a succeeded one: a summary, a download. */
  result?: (scope: { result: unknown; job: JobLike }) => unknown
  /** Under a failed one: the way to the cause, "Open row 214". */
  failure?: (scope: { job: JobLike }) => unknown
}>()

const { t, locale } = useI18n()
const slots = useSlots()
const { current, loading, unread, readAgain, result, resultError, readResult, cut: lostAt, acting, refusal, act } = useJob(props, props.resultRoute !== undefined || props.outcome !== undefined || slots['result'] !== undefined, (job, live) => {
  emit('done', job, live)
  // The panel has a line of its own, and of what is off the screen the tray tells.
  if (!live || !inline.value || !inSight.value) return
  const words = job.status === 'cancelled' ? `${name.value}: ${t('ui.cancelled')}` : t(job.status === 'failed' ? 'ui.jobFailed' : 'ui.jobReady', { name: name.value })
  void known(job).then(() => sayEnd(job.id, [`${words}.`, ...(current.value?.id === job.id && cameOut.value ? [`${cameOut.value.text}.`] : [])].join(' ')))
})
/** What came out is part of how it ended, and may still have to be read: five contacts that were skipped are no plain "ready". It is not waited for longer than somebody waits for a word. */
const known = (job: JobLike): Promise<void> => job.status !== 'succeeded' || !props.outcome || result.value !== undefined ? Promise.resolve() : new Promise((resolve) => {
  const stop = watch([result, resultError], () => over())
  const late = setTimeout(() => over(), 3000)
  function over(): void {
    stop()
    clearTimeout(late)
    resolve()
  }
})

const name = computed(() => (typeof props.title === 'function' ? current.value && props.title(current.value) : props.title) ?? (current.value ? wordsOf(current.value.kind) : ''))
const inline = computed(() => props.variant === 'inline')
/** Seconds since the connection was lost. A moment without one is nothing to speak of. */
const cutFor = computed(() => {
  const seconds = lostAt.value === undefined ? 0 : (clock.value.getTime() - lostAt.value) / 1000
  return seconds >= 3 ? seconds : undefined
})
const state = computed(() => {
  const job = current.value
  if (cutFor.value !== undefined) return 'cut'
  // Asked to stop, a worker that is heard no more does not stop either: that has to be said still.
  if (job?.status === 'running' && job.cancelRequested && silence(job, clock.value) === undefined) return 'cancelling'
  return job?.status === 'running' && job.heartbeatAt && silence(job, clock.value) !== undefined ? 'silent' : job?.status
})
const states = ['queued', 'running', 'cancelling', 'silent', 'cut', 'succeeded', 'failed', 'cancelled']
const share = computed(() => (current.value ? shareOf(current.value) : undefined))

// ---- Time ----
const clock = useNow('second', () => current.value !== undefined && !finished(current.value))
const began = computed(() => current.value?.startedAt ?? current.value?.createdAt)
const since = (from: string | null | undefined, to: Date): number | undefined => (from ? Math.max(0, (to.getTime() - Date.parse(from)) / 1000) : undefined)
/** Seconds still to go when the share last changed. Reckoned then, not anew each second: it would grow until the next report. */
const rest = ref<{ at: number; seconds: number }>()
/** Where the way counts from while the server does not say when it began: where one saw it first. */
let first: { id: string; share: number; at: number } | undefined
watch([share, () => current.value?.id, () => current.value?.status], () => {
  const job = current.value
  rest.value = undefined
  if (!job || job.status !== 'running' || share.value === undefined) return void (first = undefined)
  const at = clock.value.getTime()
  if (first?.id !== job.id || share.value < first.share) first = { id: job.id, share: share.value, at }
  const from = job.startedAt ? { share: 0, at: Date.parse(job.startedAt) } : first
  const seconds = remaining(share.value, share.value - from.share, (at - from.at) / 1000)
  rest.value = seconds === undefined ? undefined : { at, seconds }
}, { immediate: true })
const left = computed(() => {
  if (!rest.value || state.value !== 'running') return undefined
  const minutes = (rest.value.seconds - (clock.value.getTime() - rest.value.at) / 1000) / 60
  // It takes longer than it was reckoned: then nothing is said, not "0 min".
  if (minutes <= 0) return undefined
  return minutes < 1 ? t('ui.jobLeftSoon') : minutes < 90 ? t('ui.jobLeft', { n: Math.ceil(minutes) }) : t('ui.jobLeftHours', { n: Math.round(minutes / 60) })
})
const lasted = computed(() => {
  const job = current.value
  const seconds = job?.finishedAt ? since(began.value, new Date(job.finishedAt)) : undefined
  return seconds === undefined || seconds < 1 ? undefined : formatSpan(seconds)
})

// ---- Words ----
const upper = (text: string): string => text.charAt(0).toLocaleUpperCase(locale.value) + text.slice(1)
const cameOut = computed(() => {
  const said = result.value !== undefined && current.value ? props.outcome?.(result.value, current.value) : undefined
  return typeof said === 'string' ? { text: said, warning: false } : said
})
/** What it is at, at the start of the line. */
const now = computed(() => {
  const job = current.value
  if (!job) return ''
  switch (state.value) {
    case 'queued': return job.ahead ? t('ui.jobAhead', { n: job.ahead }) : t('ui.jobWaiting')
    case 'cut': return t('ui.jobCut', { time: formatSpan(cutFor.value!) })
    case 'silent': return t(job.cancelRequested ? 'ui.jobStoppingSilent' : 'ui.jobSilent', { time: formatSpan(silence(job, clock.value)!) })
    case 'cancelling': return t('ui.jobStopping')
    case 'succeeded': return cameOut.value?.text ?? (lasted.value ? t('ui.jobDoneIn', { time: lasted.value }) : t('ui.done'))
    case 'failed': return job.error ? upper(job.error) : errorClassKey(job) ? t(errorClassKey(job)!) : t('ui.jobNoReason')
    case 'cancelled': return share.value ? t('ui.jobCancelledAt', { value: formatPercent(share.value, locale.value) }) : t('ui.cancelled')
    case 'running': {
      const again = job.attempt !== undefined && job.attempt > 1 ? t('ui.jobAttempt', { n: job.attempt, total: job.maximumAttempts ?? job.attempt }) : ''
      return [job.progressMessage ? upper(job.progressMessage) : again ? '' : t('ui.running'), again].filter(Boolean).join(', ')
    }
    default: return ''
  }
})
/** Its figures, at the end of the line. */
const figures = computed(() => {
  const job = current.value
  if (!job) return ''
  if (state.value === 'running') {
    const spent = since(began.value, clock.value)
    return [share.value === undefined ? undefined : formatPercent(share.value, locale.value), left.value ?? (spent === undefined || spent < 1 ? undefined : t('ui.jobSoFar', { time: formatSpan(spent) }))].filter(Boolean).join(', ')
  }
  if (!finished(job) || !job.finishedAt) return ''
  const today = new Date(job.finishedAt).toDateString() === clock.value.toDateString()
  return [cameOut.value && lasted.value, (today ? formatTime : formatDateTime)(job.finishedAt, locale.value)].filter(Boolean).join(', ')
})
/** What another run would do is nothing to say where none is offered. */
const advice = computed(() => (current.value?.error && errorClassKey(current.value) && (props.retry || current.value.errorClass !== 'permanent') ? t(errorClassKey(current.value)!) : undefined))
/** Said aloud: what changes for the person, not each percent or second. Rows of a list say nothing, or twenty of them would talk without end. */
const news = computed(() => {
  if (inline.value || !current.value) return ''
  const said = state.value === 'queued' ? t('ui.jobWaiting') : state.value === 'running' ? t('ui.running') : state.value === 'silent' ? t('ui.jobSilentNews') : state.value === 'cut' ? t('ui.jobCutNews') : state.value === 'failed' ? `${t('ui.failed')}: ${now.value}` : now.value
  return `${name.value}. ${said}`
})

// ---- What can be done ----
const route = computed(() => (result.value === undefined || current.value === undefined ? undefined : props.resultRoute?.(result.value, current.value)))
const actions = computed(() => (current.value === undefined ? { cancel: false, retry: false } : actionsOf(current.value)))
const offered = computed(() => (resultError.value ? 'read' : props.cancel && actions.value.cancel ? 'cancel' : props.retry && actions.value.retry ? 'retry' : route.value ? 'open' : undefined))
/** One Button takes the place of the other: a press meant for Cancel must not open the result that just came, nor stop the next job in the same panel. */
const button = computed(() => offered.value && `${current.value?.id} ${offered.value}`)
const steady = useSteady(() => button.value)
/** It ends by itself while the focus is on Cancel: it goes on to what stands there then, else to the job. */
const place = ref<HTMLElement | null>(null)
useKeptFocus(place, () => place.value?.querySelector<HTMLElement>('button, a') ?? root.value)

/** In a row a long reason is three lines, and all of it on a press. */
const more = ref(false)
const cut = ref(false)
const reason = ref<HTMLElement | null>(null)
const measure = (): void => { if (reason.value && !more.value) cut.value = reason.value.scrollHeight > reason.value.clientHeight + 1 }
const sized = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure)
watch(reason, (now, before) => { if (before) sized?.unobserve(before); if (now) sized?.observe(now) }, { flush: 'post' })
onBeforeUnmount(() => sized?.disconnect())
watch(() => current.value?.id, () => { more.value = false })
/** It is on the screen, not only on the page: of one far down in a list the tray has to tell. */
const root = ref<HTMLElement | null>(null)
const inSight = ref(typeof IntersectionObserver === 'undefined')
const sight = typeof IntersectionObserver === 'undefined' ? undefined : new IntersectionObserver((entries) => { inSight.value = inView(entries.at(-1)!) }, { threshold: [0, 0.25, 0.5, 0.75, 1] })
onMounted(() => sight?.observe(root.value!))
onBeforeUnmount(() => sight?.disconnect())
watch(() => (inSight.value ? current.value?.id : undefined), (id, _, cleanup) => { if (id !== undefined) cleanup(show(id)) }, { immediate: true })
/** A function has no name to give: the Button keeps the one that govengers/jobs has for the call. */
const calls = computed(() => ({ cancel: typeof props.cancel === 'function' ? 'cancelJob' : props.cancel?.name, retry: typeof props.retry === 'function' ? 'retryJob' : props.retry?.name }))
</script>

<template>
  <div ref="root" class="ui-job" tabindex="-1" :data-variant="variant" :data-state="unread ? 'unread' : state" :aria-busy="loading || undefined">
    <Banner v-if="unread" variant="danger">
      {{ unread }}
      <template #action><Button size="sm" @click="readAgain()">{{ t('ui.retry') }}</Button></template>
    </Banner>
    <div v-else class="ui-job__body">
      <div v-if="!current" class="ui-job__wait"><Skeleton width="40%" /><Skeleton width="70%" /></div>
      <template v-else>
        <div class="ui-job__name">
          <span>{{ name }}</span>
          <Badge v-if="!states.includes(state ?? '')">{{ state }}</Badge>
        </div>
        <div class="ui-job__state">
          <ProgressBar v-if="!inline || ['running', 'cancelling', 'silent'].includes(state ?? '') || (state === 'cut' && current.status === 'running')" class="ui-job__bar" :label="name" :value="share" :still="state !== 'running' && state !== 'succeeded'" />
          <p v-if="now" :key="state" class="ui-job__line">
            <span class="ui-job__now" :data-more="more || undefined">
              <Icon v-if="state === 'succeeded'" :name="cameOut?.warning ? 'triangle-exclamation-point' : 'check'" size="sm" :data-warning="cameOut?.warning || undefined" />
              <Icon v-else-if="state === 'silent' || state === 'cut'" name="triangle-exclamation-point" size="sm" data-warning />
              <Icon v-else-if="state === 'failed'" name="circle-exclamation-point" size="sm" data-failed :label="t('ui.failed')" />
              <span ref="reason">{{ now }}</span>
            </span>
            <span v-if="figures" class="ui-job__figures">{{ figures }}</span>
          </p>
          <button v-if="inline && (cut || more)" type="button" class="ui-job__more" :aria-expanded="more" @click="more = !more">{{ t(more ? 'ui.showLess' : 'ui.showAll') }}</button>
          <p v-if="advice" class="ui-job__advice">{{ advice }}</p>
          <div v-if="state === 'failed' && $slots.failure" class="ui-job__own"><slot name="failure" :job="current" /></div>
          <div v-if="result !== undefined && $slots.result" class="ui-job__own"><slot name="result" :result="result" :job="current" /></div>
          <p v-if="resultError || refusal" class="ui-job__refusal" role="alert">{{ resultError ?? refusal }}</p>
        </div>
        <div ref="place" class="ui-job__action" v-bind="steady">
          <Button v-if="offered === 'read'" :key="button ?? ''" variant="ghost" size="sm" data-action="retryResult" @click="readResult()">{{ t('ui.retry') }}</Button>
          <Button v-else-if="offered === 'cancel'" :key="button ?? ''" variant="ghost" size="sm" :data-action="calls.cancel" :loading="acting === 'cancel'" :aria-label="`${t('ui.cancel')}: ${name}`" @click="act('cancel')">{{ t('ui.cancel') }}</Button>
          <Button v-else-if="offered === 'retry'" :key="button ?? ''" :variant="inline || current.errorClass === 'permanent' ? 'ghost' : 'secondary'" size="sm" :data-action="calls.retry" :loading="acting === 'retry'" :aria-label="`${t('ui.retryJob')}: ${name}`" @click="act('retry')">{{ t('ui.retryJob') }}</Button>
          <Button v-else-if="offered === 'open'" :key="button ?? ''" :variant="inline ? 'ghost' : 'primary'" size="sm" :to="route!" data-action="openResult" :aria-label="`${resultLabel ?? t('ui.openResult')}: ${name}`">{{ resultLabel ?? t('ui.openResult') }}</Button>
        </div>
      </template>
    </div>
    <p v-if="!inline" class="ui-visually-hidden" role="status">{{ news }}</p>
  </div>
</template>

<style scoped>
.ui-job:focus:not(:focus-visible) { outline: none; }
.ui-job { container-type: inline-size; color: var(--ui-ink); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); }
/* Name and Button, the bar, the line: in every state in the same places, so nothing moves from waiting to done. */
.ui-job__body { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--ui-space-1) var(--ui-space-4); align-items: center; }
.ui-job__name { grid-area: 1 / 1; display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-1) var(--ui-space-2); min-inline-size: 0; font-weight: var(--ui-weight-medium); overflow-wrap: anywhere; }
.ui-job__action { grid-area: 1 / 2; display: flex; justify-content: flex-end; min-block-size: var(--ui-control-h-sm); align-items: center; }
/* Its words end where the text ends, its ground lies past it. */
.ui-job__action > :deep([data-variant="ghost"]) { margin-inline-end: calc(-1 * (var(--ui-space-3) + var(--ui-border-width))); }
.ui-job__state { grid-column: 1 / -1; display: grid; gap: var(--ui-space-2); min-inline-size: 0; }
.ui-job__line { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 0 var(--ui-space-4); min-block-size: 1.5em; margin: 0; color: var(--ui-ink-2); animation: ui-job-line var(--ui-duration) var(--ui-ease-out); }
@keyframes ui-job-line { from { opacity: 0; } }
.ui-job__now { display: flex; align-items: baseline; gap: var(--ui-space-2); min-inline-size: 0; overflow-wrap: anywhere; }
/* The sign of how it ended stands beside the first line of the words, in every row in the same place. */
.ui-job__now > :deep(svg) { flex: none; align-self: start; block-size: 1.5em; color: var(--ui-success-ink); }
.ui-job__now > :deep([data-warning]) { color: var(--ui-warning-ink); }
.ui-job__now > :deep([data-failed]) { color: var(--ui-danger); }
.ui-job__figures { flex: none; color: var(--ui-muted); font-variant-numeric: tabular-nums; }
.ui-job__advice { margin: 0; color: var(--ui-muted); }
.ui-job__own { margin-block-start: var(--ui-space-1); }
.ui-job__own:empty { display: none; }
/* What follows a sign begins under the words, not under the sign. */
.ui-job__line:has(.ui-job__now > svg) > .ui-job__figures, .ui-job__line:has(.ui-job__now > svg) ~ :is(.ui-job__advice, .ui-job__own, .ui-job__more) { margin-inline-start: calc(var(--ui-icon-sm) + var(--ui-space-2)); }
.ui-job__refusal { margin: 0; color: var(--ui-danger); overflow-wrap: anywhere; }
.ui-job__more { appearance: none; justify-self: start; min-block-size: var(--ui-control-h-sm); padding: 0; border: 0; background: none; color: var(--ui-link); font: inherit; text-decoration: underline; cursor: pointer; }
.ui-job__wait { grid-column: 1 / -1; display: grid; gap: var(--ui-space-4); align-content: center; min-block-size: 4.5rem; }

/* Why it failed is what one came for: first, and as dark as the name. */
[data-state="failed"] .ui-job__line { color: var(--ui-ink); }
.ui-job[data-state="cancelled"], .ui-job[data-state="cancelling"], .ui-job[data-state="silent"], .ui-job[data-state="cut"] { --ui-progress: var(--ui-border-strong); }
.ui-job[data-state="succeeded"] { --ui-progress: var(--ui-success); }

.ui-job[data-variant="default"]:not([data-state="unread"]) { padding: var(--ui-card-p); border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); background: var(--ui-surface); }

/* ---- a row: name, state and Button stand under each other in all rows of a list ---- */
.ui-job[data-variant="inline"] { padding-block: var(--ui-row-py); }
.ui-job[data-variant="inline"] .ui-job__advice { font-size: var(--ui-text-xs); }
.ui-job[data-variant="inline"] .ui-job__now:not([data-more]) > span:last-child { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden; }
@container (min-width: 40rem) {
  [data-variant="inline"] > .ui-job__body { grid-template-columns: minmax(0, 2fr) minmax(0, 3fr) 8rem; min-block-size: calc(var(--ui-control-h-sm) + var(--ui-space-1)); }
  [data-variant="inline"] .ui-job__state { grid-area: 1 / 2; gap: var(--ui-space-1); }
  [data-variant="inline"] .ui-job__action { grid-area: 1 / 3; }
  [data-variant="inline"][data-state="failed"] > .ui-job__body { align-items: start; }
  [data-variant="inline"][data-state="failed"] :is(.ui-job__name, .ui-job__state) { padding-block-start: calc((var(--ui-control-h-sm) - 1.5em) / 2); }
}
/* On paper stands how it went, not what could be done about it. */
@media print { .ui-job__action, .ui-job__more { display: none; } }
</style>
