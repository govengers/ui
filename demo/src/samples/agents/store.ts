// The running application: one state, moved on by the clock (play/) and by what people do (commands/).
// A view reads `state` through the functions in rules/ and changes it only through act() (act.ts).
import { computed, effectScope, onScopeDispose, readonly, ref, shallowReadonly, shallowRef, watch, type ComputedRef, type Ref, type ShallowRef } from 'vue'
import { useSample, type SampleContext } from '../sample'
import { startState } from './data/start'
import type { Moment, State } from './model'
import { advance, delay, nextCue } from './play/advance'

export interface Store {
  readonly state: Readonly<ShallowRef<State>>
  /** Puts a state in place that a command or its way back has worked out. */
  commit(next: State): void
  /** The moment it is, by the clock of the sample. */
  now(): Moment
  /** Live updates rest because somebody wants to read in peace; nothing is missed. */
  readonly held: Readonly<Ref<boolean>>
  hold(rest: boolean): void
  /** Since when there is no connection; null while there is one. */
  readonly lostSince: ComputedRef<Moment | null>
}

const stores = new WeakMap<object, Store>()

/** The one store of this document, made when the first view asks for it. */
export function useStore(): Store {
  const sample = useSample()
  let store = stores.get(sample)
  if (store === undefined) stores.set(sample, store = createStore(sample))
  return store
}

function createStore({ clock, show }: Pick<SampleContext, 'clock' | 'show'>): Store {
  const state = shallowRef(startState(clock.now(), show.value === 'empty'))
  const held = ref(false)
  const lost = ref<Moment | null>(show.value === 'offline' ? clock.now() : null)
  let heldSince = 0
  let disarm: (() => void) | undefined

  // Exactly one plan on the clock: the next cue. Without a connection nothing arrives.
  function arm(): void {
    disarm?.()
    disarm = undefined
    if (lost.value !== null) return
    const cue = nextCue(state.value, held.value)
    if (cue !== undefined) disarm = clock.after(Math.max(0, cue.at - clock.now()), () => commit(state.value))
  }
  function commit(next: State): void {
    state.value = lost.value === null ? advance(next, clock.now(), held.value) : next
    arm()
  }
  // Outside of any component: the store outlives the view that asked first.
  effectScope(true).run(() => {
    watch(show, (now) => {
      lost.value = now === 'offline' ? clock.now() : null
      // Back again: what happened meanwhile arrives at once.
      commit(state.value)
    })
  })
  arm()

  return {
    // Shallow: a deep readonly() hands out proxies, and the way back of a command compares rows by identity.
    state: shallowReadonly(state), commit, now: () => clock.now(), held: readonly(held), lostSince: computed(() => lost.value),
    hold(rest) {
      if (rest === held.value) return
      if (rest) heldSince = clock.now()
      held.value = rest
      commit(rest ? state.value : delay(state.value, clock.now() - heldSince))
    },
  }
}

export interface Reading {
  /** The first answer is on its way. */
  loading: Readonly<Ref<boolean>>
  failed: Readonly<Ref<boolean>>
  retry(): void
}
/** How a view comes to its data (`?show=`): at once, late, never, or not at all. Called once per view. */
export function useReading(): Reading {
  const { show } = useSample()
  const loading = ref(show.value === 'loading' || show.value === 'slow')
  const failed = ref(show.value === 'error')
  let timer: ReturnType<typeof setTimeout> | undefined
  if (show.value === 'slow') timer = setTimeout(() => { loading.value = false }, 2500)
  onScopeDispose(() => clearTimeout(timer))
  return {
    loading: readonly(loading), failed: readonly(failed),
    retry() {
      failed.value = false
      loading.value = true
      timer = setTimeout(() => {
        loading.value = false
        failed.value = show.value === 'error'
      }, 700)
    },
  }
}
