// The searching behind a CommandPalette, so that its list changes once per text and nothing in it moves
// afterwards. All groups are asked at once; the list stands as it was until all of them answered, or the
// patience is over and one of them did. Who answers later comes in below what stands there.
import { computed, onScopeDispose, readonly, ref, shallowRef, watch, type Ref, type ShallowRef } from 'vue'
import type { LiveConnection } from '@/api/runtime'
import type { PaletteAnswer, PaletteGroup, PaletteResult } from './palette'

/** How long the quick groups wait for the slow ones after everybody was asked, in ms. */
const patience = 250
/** From when on it is said that something is on its way, in ms: `--ui-loading-delay`. */
const slowAfter = 400

export interface FoundGroup {
  key: string
  results: PaletteResult[]
  total: number
  /** It came after the list was there. */
  late: boolean
}

export interface PaletteSearch {
  /** The text the list answers; what is typed may be ahead of it. */
  answered: Readonly<Ref<string>>
  found: Readonly<ShallowRef<readonly FoundGroup[]>>
  /** Groups that have not answered, after the list is there. */
  open: Readonly<ShallowRef<readonly string[]>>
  /** Groups that could not be searched. */
  failed: Readonly<ShallowRef<readonly string[]>>
  /** The typed text has no list yet. */
  waiting: Readonly<Ref<boolean>>
  /** It has none for so long that it has to be said. */
  slow: Readonly<Ref<boolean>>
  /** Asks again. */
  retry: () => void
  /** Forgets what was found: nothing of one identity stays for the next. */
  reset: () => void
}

export function usePaletteSearch(text: () => string, groups: () => readonly PaletteGroup[], connection: Readonly<Ref<LiveConnection>>): PaletteSearch {
  const answered = ref('')
  const found = shallowRef<readonly FoundGroup[]>([])
  const open = shallowRef<readonly string[]>([])
  const failed = shallowRef<readonly string[]>([])
  const waiting = ref(false)
  const slow = ref(false)
  let run: AbortController | undefined
  let timers: ReturnType<typeof setTimeout>[] = []

  function stop(): void {
    run?.abort()
    for (const timer of timers) clearTimeout(timer)
    timers = []
    waiting.value = slow.value = false
  }

  function ask(query: string): void {
    stop()
    const asked = groups()
    if (query === '' || asked.length === 0) {
      answered.value = query
      found.value = open.value = failed.value = []
      return
    }
    const current = run = new AbortController()
    const answers = new Map<string, PaletteAnswer | undefined>()
    let shown = false
    let enough = false
    waiting.value = true

    function show(): void {
      if (shown || (answers.size < asked.length && !(enough && answers.size > 0))) return
      shown = true
      waiting.value = slow.value = false
      answered.value = query
      found.value = asked.flatMap(({ key }) => entry(key, false))
      failed.value = asked.filter(({ key }) => answers.has(key) && !answers.get(key)).map(({ key }) => key)
      open.value = asked.filter(({ key }) => !answers.has(key)).map(({ key }) => key)
    }
    const entry = (key: string, late: boolean): FoundGroup[] => {
      const answer = answers.get(key)
      return answer && answer.results.length > 0 ? [{ key, results: answer.results, total: answer.total ?? answer.results.length, late }] : []
    }
    function settle(key: string, answer: PaletteAnswer | PaletteResult[] | undefined): void {
      if (current.signal.aborted) return
      answers.set(key, Array.isArray(answer) ? { results: answer } : answer)
      if (!shown) return show()
      open.value = open.value.filter((other) => other !== key)
      if (answer) found.value = [...found.value, ...entry(key, true)]
      else failed.value = [...failed.value, key]
    }
    function begin(group: PaletteGroup): void {
      try {
        const answer = group.search(connection.value, query, current.signal)
        if (answer instanceof Promise) answer.then((result) => settle(group.key, result), () => settle(group.key, undefined))
        else settle(group.key, answer)
      } catch {
        settle(group.key, undefined)
      }
    }
    const latest = Math.max(...asked.map(({ wait = 0 }) => wait))
    timers.push(setTimeout(() => { enough = true; show() }, latest + patience), setTimeout(() => { slow.value = !shown }, slowAfter))
    for (const group of asked) {
      if (group.wait) timers.push(setTimeout(() => begin(group), group.wait))
      else begin(group)
    }
  }

  watch(text, ask, { flush: 'sync' })
  onScopeDispose(stop)
  return {
    answered: readonly(answered), found: readonly(found) as PaletteSearch['found'], open: readonly(open) as PaletteSearch['open'], failed: readonly(failed) as PaletteSearch['failed'],
    waiting: readonly(waiting), slow: computed(() => slow.value),
    retry: () => ask(text()),
    reset: () => ask(''),
  }
}
