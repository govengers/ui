// A worker in the page, for a demo of jobs that has no server: it reports as it goes on, stops at its next step
// when it is asked to, and ends the way it was told, each time it runs. Jobs it was not given to work on stand still.
import { onScopeDispose } from 'vue'
import type { JobLike } from '../../../ui/blocks/JobProgress/job'
import { now } from '../../../ui/now'

export interface Run {
  job: JobLike
  /** Seconds from its first step to its last. */
  lasts: number
  /** What it says at a share of the way, 0 to 1. */
  says?: ((share: number) => string) | undefined
  /** How it ends: with a `progress` below 100 it ends there. */
  ends: () => Partial<JobLike>
  /** It is on its way from the start. */
  moves?: boolean | undefined
}

/** How often it reports, how long it takes to begin and to stop, in ms. */
const pace = { step: 500, begin: 1200, stop: 1500 }

export function useWorker(runs: readonly Run[]): { cancel: (job: JobLike) => Promise<void>; retry: (job: JobLike) => Promise<void> } {
  const moving = new Set(runs.filter(({ moves }) => moves).map(({ job }) => job.id))
  const waits = new Set<ReturnType<typeof setTimeout>>()
  const later = (ms: number, run: () => void): void => {
    const wait = setTimeout(() => { waits.delete(wait); run() }, ms)
    waits.add(wait)
  }
  const answer = (): Promise<void> => new Promise((resolve) => later(250, resolve))
  const runOf = (job: JobLike): Run => runs.find((run) => run.job.id === job.id)!
  function end({ job }: Run, how: Partial<JobLike>): void {
    moving.delete(job.id)
    Object.assign(job, { progressMessage: '', cancelRequested: false, ...how, finishedAt: now().toISOString() })
  }
  const steps = setInterval(() => {
    for (const run of runs) {
      if (!moving.has(run.job.id)) continue
      const progress = (run.job.progress ?? 0) + (pace.step / 10) / run.lasts
      const last = run.ends()
      if (progress >= (last.progress ?? 100)) end(run, last)
      else Object.assign(run.job, { progress, progressMessage: run.says?.(progress / 100) ?? '' })
    }
  }, pace.step)
  onScopeDispose(() => { clearInterval(steps); for (const wait of waits) clearTimeout(wait) })
  return {
    async cancel(job) {
      const run = runOf(job)
      await answer()
      if (run.job.status === 'queued') return end(run, { status: 'cancelled' })
      run.job.cancelRequested = true
      later(pace.stop, () => end(run, { status: 'cancelled' }))
    },
    async retry(job) {
      const run = runOf(job)
      await answer()
      Object.assign(run.job, { status: 'queued', progress: null, progressMessage: '', error: '', errorClass: null, result: null, ahead: undefined, heartbeatAt: undefined, finishedAt: null, startedAt: null, createdAt: now().toISOString() })
      later(pace.begin, () => {
        if (run.job.status !== 'queued') return
        Object.assign(run.job, { status: 'running', startedAt: now().toISOString() })
        moving.add(run.job.id)
      })
    },
  }
}
