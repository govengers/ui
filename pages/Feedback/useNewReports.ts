// How many reports nobody has looked at yet: the number in the menu that leads to them. It is read only
// while `may` says so, for the server refuses it to everybody who is no administrator.
import { effectScope, onScopeDispose, shallowRef, watch, watchEffect, type EffectScope, type Ref } from 'vue'
import { useLive, useLiveConnection } from '@/api/vue'
// In a project: import { live } from '@/api/api'
import { live } from '@/fake/api'

export function useNewReports(may: () => boolean): Readonly<Ref<number | undefined>> {
  // Taken here: somebody may sign in later, and nothing can be injected by then.
  const connection = useLiveConnection()
  const count = shallowRef<number>()
  let scope: EffectScope | undefined
  const end = (): void => {
    scope?.stop()
    count.value = undefined
  }
  watch(may, (now) => {
    end()
    if (!now) return
    scope = effectScope(true)
    scope.run(() => {
      const read = useLive(live['feedback.distinct'], { field: 'status', filter: { where: { field: 'status', op: 'eq', value: 'new' } } }, { connection })
      watchEffect(() => { count.value = read.data.value?.reduce((sum, { count: more }) => sum + more, 0) })
    })
  }, { immediate: true })
  onScopeDispose(end)
  return count
}
