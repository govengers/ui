// The people and the projects by id: asked for once, in the shell, and there for every view.
import { computed, inject, provide, type ComputedRef, type InjectionKey } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
import type { Person, ShownProject, Team } from './model'
import { live } from './world'

export interface Directory {
  people: ComputedRef<readonly Person[]>
  projects: ComputedRef<readonly ShownProject[]>
  /** Who is signed in; undefined until the first answer. */
  me: ComputedRef<Person | undefined>
  person(id: string | null | undefined): Person | undefined
  /** The name behind an id; "Support" for the reports of customers. */
  nameOf(id: string | null | undefined): string
  /** "Tomasz": enough among colleagues. */
  firstNameOf(id: string | null | undefined): string
  projectOf(id: string | null | undefined): string
  /** Who takes issues of this team. */
  teamOf(team: Team): Person[]
}

const key: InjectionKey<Directory> = Symbol('directory')

export function provideDirectory(): Directory {
  const { t } = useI18n()
  const people = useLive(live.people)
  const projects = useLive(live.projects)
  const me = useLive(live.me)
  const person = (id: string | null | undefined): Person | undefined => people.data.value?.items.find((each) => each.id === id)
  const nameOf = (id: string | null | undefined): string => (id === 'support' ? t('projects.support') : person(id)?.name ?? '')
  const directory: Directory = {
    people: computed(() => people.data.value?.items ?? []),
    projects: computed(() => projects.data.value?.items ?? []),
    me: computed(() => me.data.value),
    person, nameOf,
    firstNameOf: (id) => (id === 'support' ? nameOf(id) : nameOf(id).split(' ')[0]!),
    projectOf: (id) => projects.data.value?.items.find((project) => project.id === id)?.name ?? '',
    teamOf: (team) => (people.data.value?.items ?? []).filter((each) => each.team === team),
  }
  provide(key, directory)
  return directory
}

export function useDirectory(): Directory {
  const directory = inject(key, undefined)
  if (directory === undefined) throw new Error('useDirectory() found none: call provideDirectory() in the shell')
  return directory
}
