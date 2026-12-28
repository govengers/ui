// Starts a test, from wherever that is offered. A slow provider (`?show=slow`) leaves some cases without an answer.
import type { Ref } from 'vue'
import { useSample } from '../../sample'
import { useAct, type Refused } from '../act'
import type { Id } from '../model'

export function useTesting(): { busy: Ref<boolean>; run: (set: Id) => Promise<Refused | null>; repair: (set: Id) => Promise<Refused | null> } {
  const { act, busy } = useAct()
  const { show } = useSample()
  const late = (): boolean => show.value === 'slow'
  return { busy, run: (set) => act('runTest', { set, late: late() }), repair: (set) => act('addSuggestion', { set, late: late() }) }
}
