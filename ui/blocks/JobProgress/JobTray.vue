<script setup lang="ts">
// JobTray: what goes on in the background, for the bar at the top of every page: how many run, all of
// them behind a press, and a word when one ends that is not on the screen. So one can start something
// long, leave the page and still hear of it. It is not there while there is nothing to say.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter, type RouteLocationRaw } from 'vue-router'
import { useLiveConnection } from '@/api/vue'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import Popover from '../../Popover/Popover.vue'
import { toast } from '../../Toast/toast'
import { finished, onScreen, type JobLike } from './job'
import JobProgress from './JobProgress.vue'
import type { JobCall, JobRead } from './useJob'

const props = defineProps<{
  /** The last ones of this person, running and ended: one live read in the frame. */
  jobs: readonly JobLike[]
  /** What each of them does: "Revenue by customer, November". */
  title: (job: JobLike) => string
  target?: JobRead | undefined
  resultRoute?: ((result: unknown, job: JobLike) => RouteLocationRaw | undefined) | undefined
  resultLabel?: string | undefined
  outcome?: ((result: unknown, job: JobLike) => string | { text: string; warning: true } | undefined) | undefined
  cancel?: JobCall | undefined
  retry?: JobCall | undefined
}>()

const { t } = useI18n()
const open = ref(false)
const running = computed(() => props.jobs.filter((job) => !finished(job)))
/** Ended while one was here, and not looked at since. */
const fresh = ref(new Set<string>())
const failed = computed(() => props.jobs.some((job) => fresh.value.has(job.id) && job.status === 'failed'))
/** Those of them that were on the screen since, in the list in here or on a page that shows them. One further down in the list was not. */
const looked = new Set<string>()
function settle(): void {
  if (looked.size > 0) fresh.value = new Set([...fresh.value].filter((id) => !looked.has(id)))
  looked.clear()
}
watch(() => [...fresh.value].filter((id) => onScreen.has(id)), (ids) => {
  for (const id of ids) looked.add(id)
  // Under an open list its Button stays as it is.
  if (!open.value) settle()
})
watch(open, (now) => { if (!now) settle() })

let before = new Map<string, boolean>()
watch(() => props.jobs, (jobs) => {
  const old = before
  before = new Map(jobs.map((job) => [job.id, finished(job)]))
  for (const job of jobs) {
    if (old.get(job.id) !== false || !finished(job) || job.status === 'cancelled') continue
    if (onScreen.has(job.id)) continue
    looked.delete(job.id)
    fresh.value = new Set([...fresh.value, job.id])
    const name = props.title(job)
    toast(job.status === 'failed'
      ? { key: `job:${job.id}`, message: t('ui.jobFailed', { name }), detail: job.error ?? undefined, variant: 'danger', action: { label: t('ui.details'), run: () => { open.value = true } } }
      : { key: `job:${job.id}`, message: t('ui.jobReady', { name }), variant: 'success', action: { label: props.resultRoute ? props.resultLabel ?? t('ui.openResult') : t('ui.details'), run: () => void toResult(job) } })
  }
}, { immediate: true, deep: true })

/** The list has no results in it: read when somebody wants to see it. Without one, or without an answer, the tray says how it stands. */
const connection = useLiveConnection()
const router = useRouter()
async function toResult(job: JobLike): Promise<void> {
  const result = job.result ?? (props.resultRoute && props.target ? await connection.value.query(props.target, { id: job.id }).then((read) => read.result, () => undefined) : undefined)
  const route = result == null ? undefined : props.resultRoute?.(result, job)
  if (route) void router.push(route)
  else open.value = true
}
</script>

<template>
  <Popover v-if="open || running.length > 0 || fresh.size > 0" v-model="open" :title="t('ui.jobsTitle')" align="end">
    <template #trigger="{ expanded, toggle }">
      <Button variant="ghost" size="sm" v-bind="expanded" @click="toggle">
        <template #icon><Icon :name="running.length > 0 ? 'loader-circle' : failed ? 'circle-exclamation-point' : 'check'" :busy="running.length > 0" class="ui-job-tray__sign" :data-failed="failed || undefined" /></template>
        {{ running.length > 0 ? t('ui.jobsRunning', { n: running.length }) : t('ui.jobsReady', { n: fresh.size }) }}
      </Button>
    </template>
    <ul v-if="open && jobs.length > 0" class="ui-job-tray">
      <li v-for="job in jobs" :key="job.id">
        <JobProgress variant="inline" :job="job" :title="title" :target="target" :result-route="resultRoute" :result-label="resultLabel" :outcome="outcome" :cancel="cancel" :retry="retry" />
      </li>
    </ul>
    <p v-else class="ui-job-tray__none">{{ t('ui.jobsNone') }}</p>
  </Popover>
</template>

<style scoped>
.ui-job-tray { inline-size: 24rem; max-inline-size: 100%; margin: 0; padding: 0; list-style: none; }
.ui-job-tray > li + li { border-block-start: 1px solid var(--ui-border); }
.ui-job-tray__sign[data-failed] { color: var(--ui-danger); }
.ui-job-tray__none { margin: 0; color: var(--ui-muted); font-size: var(--ui-text-sm); }
</style>
