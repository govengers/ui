// The running application: one state, moved on by the clock (play/) and by what people do (commands/).
// A view reads `state` through the functions in rules/ and changes it only through act() (act.ts).
import { computed, effectScope, onScopeDispose, readonly, ref, shallowReadonly, shallowRef, watch, type ComputedRef, type Ref, type ShallowRef } from 'vue'
import { useSample, type SampleContext } from '../sample'
import { startState } from './data/start'
import type { Id, Moment, State } from './model'
import { advance, nextCue } from './play/advance'

export interface Store {
  readonly state: Readonly<ShallowRef<State>>
  /** Puts a state in place that a command or its way back has worked out. */
  commit(next: State): void
  /** The moment it is, by the clock of the sample. */
  now(): Moment
  /** Since when live updates rest because somebody wants to read in peace; null while they come. Nothing is missed. */
  readonly heldSince: Readonly<Ref<Moment | null>>
  hold(rest: boolean): void
  /** Whoever does something while live updates rest does it to what is there now: the picture comes to this moment, and rests again from it. */
  catchUp(): void
  /** Since when there is no connection; null while there is one. */
  readonly lostSince: ComputedRef<Moment | null>
  /** The model provider is behind: what it says about today is not here yet. */
  readonly late: ComputedRef<boolean>
  /** Instructions that were typed and are not in the draft yet, by agent: without a connection they wait here, whatever is looked at meanwhile. */
  readonly unsaved: Map<Id, string>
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
  const heldSince = ref<Moment | null>(null)
  const isHeld = (): boolean => heldSince.value !== null
  const lost = ref<Moment | null>(show.value === 'offline' ? clock.now() : null)
  let disarm: (() => void) | undefined

  // Exactly one plan on the clock: the next cue. Without a connection nothing arrives.
  function arm(): void {
    disarm?.()
    disarm = undefined
    if (lost.value !== null) return
    const cue = nextCue(state.value, isHeld())
    if (cue !== undefined) disarm = clock.after(Math.max(0, cue.at - clock.now()), () => commit(state.value))
  }
  function commit(next: State): void {
    state.value = lost.value === null ? advance(next, clock.now(), isHeld()) : next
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
    state: shallowReadonly(state), commit, now: () => clock.now(), heldSince: readonly(heldSince), lostSince: computed(() => lost.value), late: computed(() => show.value === 'slow'), unsaved: new Map(),
    hold(rest) {
      if (rest === isHeld()) return
      heldSince.value = rest ? clock.now() : null
      // The agents went on meanwhile: what they did arrives at once, as after a lost connection.
      commit(state.value)
    },
    catchUp() {
      if (!isHeld()) return
      heldSince.value = null
      commit(state.value)
      heldSince.value = clock.now()
      arm()
    },
  }
}

export interface Reading {
  /** The first answer is on its way. */
  loading: Readonly<Ref<boolean>>
  failed: Readonly<Ref<boolean>>
  /** It has failed and is not here yet, also while it is tried again: what stood away from the failure comes back with the data only. */
  missing: Readonly<Ref<boolean>>
  retry(): void
}
/** How a view comes to its data (`?show=`): at once, late, never, or not at all. Called once per view. */
export function useReading(): Reading {
  const { show } = useSample()
  const loading = ref(show.value === 'loading' || show.value === 'slow')
  const failed = ref(show.value === 'error')
  const missing = ref(failed.value)
  let timer: ReturnType<typeof setTimeout> | undefined
  if (show.value === 'slow') timer = setTimeout(() => { loading.value = false }, 2500)
  onScopeDispose(() => clearTimeout(timer))
  return {
    loading: readonly(loading), failed: readonly(failed), missing: readonly(missing),
    retry() {
      failed.value = false
      loading.value = true
      timer = setTimeout(() => {
        loading.value = false
        failed.value = missing.value = show.value === 'error'
      }, 700)
    },
  }
}
