// What keeps the page from its server, in the words of the person in front of it, and since when.
import { computed, onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'
import type { LiveStatus } from '@/api/runtime'
import { now } from '../../now'

/**
 * offline: this device has no network. server: it has, but nothing answers. session: the server let the
 * person go. version: the page is older than the server and cannot talk to it any more.
 */
export type Cause = 'offline' | 'server' | 'session' | 'version'

/** A drop shorter than this is not worth a word: a deploy, a tunnel, another network. */
export const patience = 1500
/** The first connection may take longer: until then the page itself says that it loads. */
export const firstPatience = 10_000

/**
 * `cause` is undefined while all is well or the drop is young. `since` is when that cause began: the network
 * went, or the server was first lost and the data stands still. `back` says for a moment after a trouble that was
 * shown what has come back: the connection, or the network alone, over which nothing was read yet.
 */
export function useConnection(status: Readonly<Ref<LiveStatus>>, outdated: () => boolean | undefined, signedIn: () => boolean | undefined) {
  const online = ref(navigator.onLine)
  const wasOpen = ref(false)
  /** When the network went, and when the server did. A page that opened without them does not know. */
  const offlineAt = ref<Date>()
  const lostAt = ref<Date>()
  const cause = ref<Cause>()
  const back = ref<'connection' | 'network'>()
  let timer: ReturnType<typeof setTimeout> | undefined
  let first: ReturnType<typeof setTimeout> | undefined
  /** The first connection has not come for so long that somebody asks. */
  const slow = ref(false)

  // The event says it, not only the flag: a sample or a test can play it.
  const goOffline = (): void => { online.value = false; offlineAt.value ??= now() }
  const goOnline = (): void => { online.value = true; offlineAt.value = undefined }
  onMounted(() => {
    window.addEventListener('offline', goOffline)
    window.addEventListener('online', goOnline)
  })
  onBeforeUnmount(() => {
    window.removeEventListener('offline', goOffline)
    window.removeEventListener('online', goOnline)
    clearTimeout(timer)
    clearTimeout(first)
  })

  // The first connection takes its time; one after it had been open is a loss. An ended one is lost, too.
  const lost = computed(() => ['reconnecting', 'ended'].includes(status.value) || (status.value === 'connecting' && (wasOpen.value || slow.value)))
  const trouble = computed<Cause | undefined>(() => {
    // A session that changes hands ends its connection too, and has the next one as soon as the server answers.
    if (status.value === 'ended' && !signedIn()) return 'session'
    if (outdated()) return 'version'
    if (!online.value) return 'offline'
    return lost.value ? 'server' : undefined
  })
  const since = computed(() => ({ offline: offlineAt.value, server: lostAt.value, session: undefined, version: undefined })[cause.value ?? 'session'])
  /** There is a new connection since the trouble began, not only one that nobody has asked anything yet. */
  let renewed = false
  watch(status, (value) => {
    clearTimeout(first)
    slow.value = false
    if (value === 'connecting' && !wasOpen.value) first = setTimeout(() => { slow.value = true }, firstPatience)
    if (lost.value) lostAt.value ??= wasOpen.value ? now() : undefined
    else lostAt.value = undefined
    if (value === 'open') wasOpen.value = renewed = true
  }, { immediate: true })
  watch(trouble, (value, before) => {
    if (value && before) {
      // One outage, whatever its cause is from moment to moment: the wait began with the first. Once something is said, the next cause follows at once.
      if (cause.value) cause.value = value
      return
    }
    clearTimeout(timer)
    back.value = undefined
    if (value) {
      renewed = false
      timer = setTimeout(() => { cause.value = trouble.value }, patience)
    } else if (cause.value) {
      back.value = renewed ? 'connection' : cause.value === 'offline' ? 'network' : undefined
      cause.value = undefined
      timer = setTimeout(() => { back.value = undefined }, 2500)
    }
  }, { immediate: true })
  return { cause, since, back }
}
