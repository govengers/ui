// The form for a new issue belongs to the frame and opens from any view: `useNewIssue()({ status:
// 'doing' })` fills in what the place says already (a column, a project, a cycle).
import { inject, provide, ref, type InjectionKey, type Ref } from 'vue'
import type { IssuePatch } from './commands'

export type OpenNewIssue = (given?: IssuePatch) => void
const key: InjectionKey<OpenNewIssue> = Symbol('newIssue')

export function provideNewIssue(): { isOpen: Ref<boolean>; given: Ref<IssuePatch | undefined>; open: OpenNewIssue } {
  const isOpen = ref(false)
  const given = ref<IssuePatch>()
  const open: OpenNewIssue = (patch) => {
    given.value = patch
    isOpen.value = true
  }
  provide(key, open)
  return { isOpen, given, open }
}

export function useNewIssue(): OpenNewIssue {
  const open = inject(key, undefined)
  if (open === undefined) throw new Error('useNewIssue() found none: call provideNewIssue() in the shell')
  return open
}
