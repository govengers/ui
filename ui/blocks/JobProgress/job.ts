// JobProgress's job shape: the view govengers/jobs answers (postgresadapter.View, J55), and what
// the block says of it: how far it is, how long still, what can be done, when it ended.
import { shallowReactive } from 'vue'

/** What JobProgress reads of a job; govengers/jobs' view carries these fields and more. */
export interface JobLike {
  id: string
  kind: string
  /**
   * postgresadapter.State: queued | running | succeeded | failed | cancelled. A string, since
   * livewire generates a named Go string type as string unless the application lists it in
   * generate.Options.Enums; an unknown status shows as it is.
   */
  status: string
  /** Percent, 0 to 100; null while the attempt reported none, 100 once succeeded. */
  progress: number | null
  /** What the handler said with its last report, "row 214 of 500". */
  progressMessage?: string | undefined
  /** What the handler left with SetResult. Null in the items of the list read: read the item. */
  result?: unknown
  /** The last failed attempt's error, "" without one; kept when a retry succeeded. */
  error?: string | null | undefined
  /** govengers/jobs ErrorClass of the last failed attempt: transient | permanent | lease_expired. */
  errorClass?: string | null | undefined
  /** A cancel reached the running job; it stops at its next heartbeat. */
  cancelRequested?: boolean | undefined
  /** ISO 8601. */
  createdAt?: string | undefined
  /** When this attempt began, as govengers/jobs' view tells it. Without it the time counts from `createdAt`, in another run as well. */
  startedAt?: string | null | undefined
  finishedAt?: string | null | undefined
  /** When its worker was last heard. */
  heartbeatAt?: string | null | undefined
  attempt?: number | undefined
  maximumAttempts?: number | undefined
  /** How many stand in the queue before it. */
  ahead?: number | undefined
}

/** A job that ended: succeeded, failed (dead) or cancelled. */
export const finished = (job: JobLike): boolean => job.status === 'succeeded' || job.status === 'failed' || job.status === 'cancelled'

/** Which end it is: of one that ran again while nobody could see it, the next one is another. Undefined while it runs. */
export const endOf = (job: JobLike | undefined): string | undefined => (job && finished(job) ? [job.id, job.status, job.finishedAt].join(' ') : undefined)

/** The actions the job allows: cancel while queued or running and no cancel is on its way, retry once dead. */
export function actionsOf(job: JobLike): { cancel: boolean; retry: boolean } {
  return {
    cancel: (job.status === 'queued' || job.status === 'running') && job.cancelRequested !== true,
    retry: job.status === 'failed',
  }
}

/** How far it came, 0 to 1: undefined while it was not told, all of it once it succeeded. */
export function shareOf(job: JobLike): number | undefined {
  if (job.status === 'succeeded') return 1
  if (job.status === 'queued' || typeof job.progress !== 'number') return undefined
  return Math.min(1, Math.max(0, job.progress / 100))
}

/** The ui.* key that says what a failed job's error class means; none for a transient error. */
export function errorClassKey(job: JobLike): 'ui.jobPermanent' | 'ui.jobLeaseExpired' | undefined {
  if (job.status !== 'failed') return undefined
  if (job.errorClass === 'permanent') return 'ui.jobPermanent'
  if (job.errorClass === 'lease_expired') return 'ui.jobLeaseExpired'
  return undefined
}

/** Words from a code word, for want of a title: "monthlyReport" and "monthly-report" are "Monthly report". */
export function wordsOf(kind: string): string {
  const words = kind.replace(/([a-z\d])([A-Z])/g, '$1 $2').replace(/[._-]+/g, ' ').trim().toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/** Seconds still to go, when it gained so much in so many seconds and is at `share`. Nothing before a tenth and ten seconds: until then it is a guess. */
export function remaining(share: number, gained: number, seconds: number): number | undefined {
  return gained < 0.1 || seconds < 10 || share >= 1 ? undefined : (seconds / gained) * (1 - share)
}

/** Its worker reports every few seconds; this long without a word something is wrong, in seconds. */
export const quietFor = 30
/** Seconds since the worker was heard, once that is too long; undefined while all is well or nobody tells. */
export function silence(job: JobLike, now: Date): number | undefined {
  if (job.status !== 'running' || !job.heartbeatAt) return undefined
  const seconds = (now.getTime() - Date.parse(job.heartbeatAt)) / 1000
  return seconds >= quietFor ? seconds : undefined
}

/** Half of it is to be seen, or it fills half of the screen: an edge at the foot of the window shows nobody how it ended. */
export const inView = ({ intersectionRatio, intersectionRect, rootBounds }: Pick<IntersectionObserverEntry, 'intersectionRatio' | 'intersectionRect' | 'rootBounds'>): boolean =>
  intersectionRatio >= 0.5 || (rootBounds !== null && intersectionRect.height >= rootBounds.height / 2)

/** The jobs that a JobProgress shows right now, by id: JobTray says nothing about what one can see. */
export const onScreen = shallowReactive(new Map<string, number>())
export function show(id: string): () => void {
  onScreen.set(id, (onScreen.get(id) ?? 0) + 1)
  return () => {
    const left = (onScreen.get(id) ?? 1) - 1
    if (left > 0) onScreen.set(id, left)
    else onScreen.delete(id)
  }
}
