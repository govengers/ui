// useJob: one job as it runs: followed by its id, or a row the page holds; its result, read once when
// the row has none; Cancel and Retry; and the end, told once per run.
import { computed, shallowRef, watch, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { ApiError, type LiveTarget, type MutationTarget } from '@/api/runtime'
import { useLive, useLiveConnection, useLiveStatus } from '@/api/vue'
import { rememberFocus } from '../../focus'
import { now as nowOf } from '../../now'
import { errorText, isTemporary } from '../../submit'
import { endOf, finished, type JobLike } from './job'

export type JobRead = LiveTarget<{ id: string }, JobLike>
/** The mutation, or a function of the page that does it. */
export type JobCall = MutationTarget<{ id: string }, undefined, JobLike> | ((job: JobLike) => Promise<unknown>)

export interface JobSource {
  target?: JobRead | undefined
  id?: string | undefined
  job?: JobLike | undefined
  cancel?: JobCall | undefined
  retry?: JobCall | undefined
}

export interface FollowedJob {
  current: ComputedRef<JobLike | undefined>
  loading: ComputedRef<boolean>
  /** Why it cannot be read, in a sentence. */
  unread: ComputedRef<string | undefined>
  readAgain: () => void
  result: ComputedRef<unknown>
  /** Why its result cannot be read. */
  resultError: ComputedRef<string | undefined>
  readResult: () => Promise<void>
  /** When the connection was lost, in ms, as long as it is not back and the job is not over: what is known of it is of then. */
  cut: ComputedRef<number | undefined>
  acting: ComputedRef<'cancel' | 'retry' | undefined>
  /** Why Cancel or Retry was refused; it belongs to this job on this connection. */
  refusal: ComputedRef<string | undefined>
  act: (action: 'cancel' | 'retry') => Promise<void>
}

/** `ended`: its run is over; `live` is false when it was over before anybody looked. */
export function useJob(source: JobSource, wantsResult: boolean, ended: (job: JobLike, live: boolean) => void): FollowedJob {
  const { t } = useI18n()
  const connection = useLiveConnection()

  // ponytail: the source is fixed at mount; a page that switches between `job` and `target` keys the block.
  const live = source.job === undefined && source.target !== undefined ? useLive(source.target, () => ({ id: source.id ?? '' })) : undefined
  /** What the read holds is of the job before until the first answer for another id: that one is not shown, and above all not cancelled. */
  const current = computed(() => source.job ?? (live?.data.value?.id === source.id ? live?.data.value : undefined))
  const say = (error: unknown): string => (error instanceof ApiError && error.code === 'not_found' ? t('ui.jobGone') : errorText(error, t))

  // A list row carries no result (govengers/jobs leaves it out of the list): a succeeded row
  // without one is read once through the item read. A finished job never changes.
  const fetched = shallowRef<{ id: string; connection: unknown; result: unknown }>()
  const status = useLiveStatus()
  const resultId = () => (source.job?.status === 'succeeded' && source.job.result == null ? source.job.id : undefined)
  let reading: { id: string; connection: unknown } | undefined
  // A read lost with the socket: retried once the socket is open, and by hand, since a page without
  // a live read leaves the socket idle after the drop and it never opens by itself.
  const lost = shallowRef<{ id: string; connection: unknown; message: string }>()
  async function readResult(): Promise<void> {
    const id = resultId()
    const socket = connection.value
    if (id === undefined || source.target === undefined || !wantsResult) return
    if ((fetched.value?.id === id && fetched.value.connection === socket) || (reading?.id === id && reading.connection === socket)) return
    const keep = (result: unknown) => {
      if (source.job?.id === id && connection.value === socket) fetched.value = { id, connection: socket, result }
    }
    reading = { id, connection: socket }
    lost.value = undefined
    try {
      keep((await socket.query(source.target, { id })).result)
    } catch (error) {
      // A refusal (a job past its retention) is final and shows no result; a server that is busy or broken is asked again.
      if (!isTemporary(error)) keep(undefined)
      else if (source.job?.id === id && connection.value === socket) lost.value = { id, connection: socket, message: errorText(error, t) }
    } finally {
      if (reading?.id === id && reading.connection === socket) reading = undefined
    }
  }
  watch([resultId, connection], readResult, { immediate: true })
  watch(() => status.value === 'open', (open) => open && void readResult())
  const result = computed(() => {
    const job = current.value
    if (job?.status !== 'succeeded') return undefined
    if (source.job === undefined || job.result != null) return job.result ?? undefined
    return fetched.value?.id === job.id && fetched.value.connection === connection.value ? fetched.value.result ?? undefined : undefined
  })

  // Cancel and Retry run over the socket; the answer upserts the job into the live reads.
  /** On its way, for each job and connection by itself: while one is stopped, another one can be, too. */
  const running = shallowRef<readonly { connection: unknown; id: string; action: 'cancel' | 'retry' }[]>([])
  const acting = computed(() => running.value.find(({ connection: socket, id }) => socket === connection.value && id === current.value?.id)?.action)
  const failure = shallowRef<{ connection: unknown; id: string; message: string }>()
  async function act(action: 'cancel' | 'retry'): Promise<void> {
    const mutation = action === 'cancel' ? source.cancel : source.retry
    const job = current.value
    if (mutation === undefined || job === undefined || acting.value !== undefined) return
    const socket = connection.value
    // The Button goes with the state it was for: the focus goes on to what stands there then.
    const back = rememberFocus()
    const mine = { connection: socket, id: job.id, action }
    running.value = [...running.value, mine]
    failure.value = undefined
    try {
      await (typeof mutation === 'function' ? mutation(job) : socket.call(mutation, { id: job.id }, undefined))
    } catch (error) {
      failure.value = { connection: socket, id: job.id, message: error instanceof ApiError && error.code === 'conflict' ? t('ui.jobChanged') : say(error) }
    } finally {
      running.value = running.value.filter((one) => one !== mine)
      back()
    }
  }

  const since = shallowRef<number>()
  watch(status, (now) => { since.value = now === 'reconnecting' ? since.value ?? nowOf().getTime() : undefined }, { immediate: true })

  let reported: string | undefined
  let seen: string | undefined
  // By what counts and not by the object: a page may change the job it holds in place.
  watch([() => current.value?.id, () => current.value?.status, () => current.value?.finishedAt], () => {
    const job = current.value
    if (job === undefined) return
    const [before, end] = [seen, endOf(job)]
    seen = job.id
    if (end === undefined) return void (reported = undefined) // it runs, again perhaps: its end is told, too
    if (end === reported) return
    reported = end
    // One that somebody saw fail, and that ran again while the connection was gone, has ended before their eyes.
    ended(job, before === job.id)
  }, { immediate: true })

  return {
    current,
    loading: computed(() => live !== undefined && current.value === undefined && !live.error.value),
    unread: computed(() => (live?.error.value ? say(live.error.value) : undefined)),
    readAgain: () => live?.retry(),
    result,
    resultError: computed(() => {
      const read = lost.value
      return read !== undefined && read.id === resultId() && read.connection === connection.value ? read.message : undefined
    }),
    readResult,
    cut: computed(() => (current.value && !finished(current.value) ? since.value : undefined)),
    acting,
    refusal: computed(() => (failure.value?.connection === connection.value && failure.value.id === current.value?.id ? failure.value.message : undefined)),
    act,
  }
}
