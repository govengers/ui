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

/**
 * `cause` is undefined while all is well or the drop is young. `since` is the moment the data stands
 * at. `back` is true for a moment after a trouble that was shown has gone and the server is there: a
 * network alone, with nothing read over it yet, is no connection.
 */
export function useConnection(status: Readonly<Ref<LiveStatus>>, outdated: () => boolean | undefined, signedIn: () => boolean | undefined) {
  const online = ref(navigator.onLine)
  const wasOpen = ref(false)
  const since = ref<Date>()
  const cause = ref<Cause>()
  const back = ref(false)
  let timer: ReturnType<typeof setTimeout> | undefined

  // The event says it, not only the flag: a sample or a test can play it.
  const goOffline = (): void => { online.value = false }
  const goOnline = (): void => { online.value = true }
  onMounted(() => {
    window.addEventListener('offline', goOffline)
    window.addEventListener('online', goOnline)
  })
  onBeforeUnmount(() => {
    window.removeEventListener('offline', goOffline)
    window.removeEventListener('online', goOnline)
    clearTimeout(timer)
  })

  const trouble = computed<Cause | undefined>(() => {
    // A session that changes hands ends its connection too, and has the next one as soon as the server answers.
    if (status.value === 'ended') return signedIn() ? 'server' : 'session'
    if (outdated()) return 'version'
    if (!online.value) return 'offline'
    // The first connection takes its time; one after it had been open is a loss.
    return status.value === 'reconnecting' || (status.value === 'connecting' && wasOpen.value) ? 'server' : undefined
  })
  watch(status, (value) => { if (value === 'open') wasOpen.value = true }, { immediate: true })
  watch(trouble, (value, before) => {
    clearTimeout(timer)
    back.value = false
    if (value) {
      if (!before) since.value = wasOpen.value ? now() : undefined
      // Once something is said, the next cause follows at once.
      if (cause.value) cause.value = value
      else timer = setTimeout(() => { cause.value = value }, patience)
    } else if (cause.value) {
      cause.value = undefined
      back.value = status.value === 'open'
      timer = setTimeout(() => { back.value = false }, 2500)
    }
  }, { immediate: true })
  return { cause, since, back }
}
