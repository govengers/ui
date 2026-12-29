// The form for a new issue belongs to the frame and opens from any view: `useNewIssue()({ status:
// 'doing' })` fills in what the place says already (a column, a project, a cycle).
import { inject, onBeforeUnmount, provide, ref, type InjectionKey, type Ref } from 'vue'
import type { IssuePatch } from './commands'

export type OpenNewIssue = (given?: IssuePatch) => void
type Place = () => IssuePatch | undefined
const key: InjectionKey<{ open: OpenNewIssue; at: Ref<Place | undefined> }> = Symbol('newIssue')

export function provideNewIssue(): { isOpen: Ref<boolean>; given: Ref<IssuePatch | undefined>; open: OpenNewIssue } {
  const isOpen = ref(false)
  const given = ref<IssuePatch>()
  const at = ref<Place>()
  const open: OpenNewIssue = (patch) => {
    given.value = patch ?? at.value?.()
    isOpen.value = true
  }
  provide(key, { open, at })
  return { isOpen, given, open }
}

/** `place`: what the open view says about an issue that is written on it, also with the key and from the bar. */
export function useNewIssue(place?: Place): OpenNewIssue {
  const form = inject(key, undefined)
  if (form === undefined) throw new Error('useNewIssue() found none: call provideNewIssue() in the shell')
  if (place) {
    form.at.value = place
    onBeforeUnmount(() => { if (form.at.value === place) form.at.value = undefined })
  }
  return form.open
}
