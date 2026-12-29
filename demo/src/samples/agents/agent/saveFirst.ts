// Instructions that were typed and could not be saved wait in the store, whatever is looked at meanwhile. Before the draft
// is tested or goes live they go into it: neither may be about words that are not the last ones.
import { useAct, type Refused } from '../act'
import type { Id } from '../model'
import { useStore } from '../store'

export function useSaveFirst(): (agent: Id) => Promise<Refused | null> {
  const { act } = useAct()
  const { unsaved } = useStore()
  return async (agent) => {
    const typed = unsaved.get(agent)
    if (typed === undefined) return null
    const refused = await act('editDraft', { agent, changes: { instructions: typed } })
    if (refused === null && unsaved.get(agent) === typed) unsaved.delete(agent)
    return refused
  }
}
