// Trying again from a step begins a new run; one comes to it at once, for there it goes on.
import { useRouter } from 'vue-router'
import { useAct, type Refused } from '../act'
import type { Id } from '../model'
import { linkTo } from '../routes'
import { useStore } from '../store'

export function useRetry() {
  const router = useRouter()
  const { state } = useStore()
  const { act, busy } = useAct()
  async function retry(run: Id, step: Id): Promise<Refused | null> {
    const refused = await act('retryFrom', { run, step })
    const next = state.value.runs.at(-1)
    if (refused === null && next?.continues === run) await router.push(linkTo('runs.detail', { id: next.id })!)
    return refused
  }
  return { retry, busy }
}
