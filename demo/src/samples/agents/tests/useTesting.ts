// Starts a test, from wherever that is offered. A slow provider (`?show=slow`) leaves some cases without an answer.
import type { Ref } from 'vue'
import { useSample } from '../../sample'
import { useAct, type Refused } from '../act'
import { useSaveFirst } from '../agent/saveFirst'
import type { Id } from '../model'
import { get } from '../rules/tables'
import { useStore } from '../store'

export function useTesting(): { busy: Ref<boolean>; run: (set: Id) => Promise<Refused | null>; repair: (set: Id) => Promise<Refused | null> } {
  const { act, busy } = useAct()
  const { show } = useSample()
  const { state } = useStore()
  const saveFirst = useSaveFirst()
  const late = (): boolean => show.value === 'slow'
  const saved = (set: Id): Promise<Refused | null> => saveFirst(get(state.value, 'sets', set).agent)
  return { busy, run: async (set) => await saved(set) ?? act('runTest', { set, late: late() }), repair: async (set) => await saved(set) ?? act('addSuggestion', { set, late: late() }) }
}
