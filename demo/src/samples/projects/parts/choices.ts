// What each field of an issue can be, as the options of a picker, with what helps to choose: who has
// room in that week, how full a cycle is, which day Friday is. The shell asks for it once
// (provideChoices), so that fifty rows of pickers read it from here.
import { computed, inject, provide, type InjectionKey } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
import type { ListOption } from '../../../../../ui/listbox'
import { addDays, fridayOf, mondayOf } from '../days'
import type { Directory } from '../directory'
import { marks } from '../marks'
import { priorities, statuses, type Issue, type Priority, type Status } from '../model'
import { isEstimate } from '../rules/issues'
import type { RoomRead } from '../server/reads'
import { useWords } from '../words'
import { live } from '../world'

/** The fields of an issue that are chosen from a list, wherever it stands. */
export const planFields = ['status', 'assignee', 'reviewer', 'priority', 'estimate', 'due', 'cycle', 'project', 'labels'] as const
export type PlanField = (typeof planFields)[number]

/** The letter that opens each of them, on every view. */
export const letters = { status: 's', assignee: 'a', priority: 'p', estimate: 'e', cycle: 'y' } as const
export type LetterField = keyof typeof letters

export interface Choices {
  /** The options of a field for these issues; the first one decides where only one can. */
  optionsOf(field: PlanField, issues: readonly Issue[]): ListOption[]
  /** The words for no value; undefined where there is always one. */
  noneOf(field: PlanField): string | undefined
  /** How full a cycle is: for the meter beside it. */
  cycle(number: number): RoomRead['cycles'][number] | undefined
  /** Makes an option of what was typed; undefined: it means nothing there. */
  made(field: PlanField, text: string): ListOption | undefined
}
const key: InjectionKey<Choices> = Symbol('choices')

export function provideChoices(directory: Directory): void {
  const { t } = useI18n()
  const { projects, people, nameOf } = directory
  const words = useWords(directory)
  const room = useLive(live.room)
  const labels = useLive(live['issues.facets'], () => ({}))

  const icon = (kind: 'status' | 'priority', value: string): Pick<ListOption, 'icon' | 'tone'> => {
    const { icon, tone } = (marks[kind] as Record<string, (typeof marks.status)[Status]>)[value]!
    return { icon, ...(tone === 'plain' || tone === 'quiet' ? {} : { tone }) }
  }
  const status = (value: Status): ListOption => ({ value, label: t(marks.status[value].word), ...icon('status', value) })
  const priority = (value: Priority): ListOption => ({ value, label: t(marks.priority[value].word), ...icon('priority', value) })
  const days = (count: number): ListOption => ({ value: count, label: words.days(count) })

  /** Everybody of the teams these issues belong to; who is not in all of them cannot take all of them. */
  function persons(issues: readonly Issue[]): ListOption[] {
    const teams = new Set(issues.map(({ team }) => team))
    // The week it is planned in; what is planned nowhere would begin in this one.
    const week = issues[0]?.week ?? mondayOf(words.today.value)
    return people.value.filter(({ team }) => team !== null && teams.has(team)).map(({ id, name, team }) => {
      const left = room.data.value?.people[id]?.[week]
      const hint = left === undefined ? undefined : left === null ? t('projects.choose.away') : left > 0 ? t('projects.choose.free', { days: words.days(left) }) : left < 0 ? t('projects.choose.over', { days: words.days(-left) }) : t('projects.choose.full')
      return { value: id, label: name, avatar: true, ...(teams.size > 1 ? { disabled: true, note: t('projects.choose.onlyTeam', { team: t(`projects.teams.${team}`) }) } : hint === undefined ? {} : { hint }) }
    })
  }
  const ahead = computed(() => {
    const today = words.today.value
    const friday = fridayOf(mondayOf(today))
    const end = room.data.value?.cycles.find(({ state }) => state === 'current')?.end
    return [today, addDays(today, 1), friday, ...(end === undefined ? [] : [end]), fridayOf(addDays(mondayOf(today), 7))].filter((day, at, all) => day >= today && all.indexOf(day) === at).sort()
  })

  provide(key, {
    cycle: (number) => room.data.value?.cycles.find((cycle) => cycle.number === number),
    noneOf: (field) => ({ assignee: t('projects.fields.nobody'), due: t('projects.fields.noDue'), cycle: t('projects.fields.noCycle'), project: t('projects.fields.noProject'), estimate: t('projects.fields.noDays'), labels: t('projects.fields.noLabels'), status: undefined, reviewer: undefined, priority: undefined })[field],
    optionsOf(field, issues) {
      const [first] = issues
      switch (field) {
        case 'status': return statuses.filter((value) => value !== 'triage' || first?.status === 'triage').map(status)
        case 'priority': return priorities.map(priority)
        case 'assignee': return persons(issues)
        case 'reviewer': return people.value.filter(({ id, team }) => id === first?.reviewer || (team !== null && team === first?.team && id !== first.assignee)).map(({ id }) => ({ value: id, label: nameOf(id), avatar: true }))
        case 'estimate': return [...new Set([0.5, 1, 2, 3, 5, 8, ...issues.flatMap(({ estimate }) => (estimate === null ? [] : [estimate]))])].sort((left, right) => left - right).map(days)
        case 'due': return [...new Set([...(first?.due ? [first.due] : []), ...ahead.value])].sort().map((day) => ({ value: day, label: words.Day(day), ...(words.day(day) === words.date(day) ? {} : { hint: words.date(day) }) }))
        case 'cycle': return (room.data.value?.cycles ?? []).map(({ number }) => ({ value: number, label: `${t('projects.fields.cycle')} ${number}` }))
          .concat(first?.cycle != null && !room.data.value?.cycles.some(({ number }) => number === first.cycle) ? [{ value: first.cycle, label: `${t('projects.fields.cycle')} ${first.cycle}` }] : [])
        case 'project': return projects.value.map(({ id, name }) => ({ value: id, label: name }))
        case 'labels': return (labels.data.value?.['labels'] ?? []).map(({ value }) => ({ value: String(value), label: String(value) }))
      }
    },
    made(field, text) {
      if (field === 'labels') return { value: text.trim().toLocaleLowerCase(), label: text.trim().toLocaleLowerCase() }
      // "3", "0,5", "2 days", "3 T": nothing is made of "-2" or "1/2" that nobody meant.
      const [, count] = /^(\d+(?:[.,]\d+)?)\s*\p{L}*\.?$/u.exec(text.trim()) ?? []
      return field === 'estimate' && count !== undefined && isEstimate(Number(count.replace(',', '.'))) ? days(Number(count.replace(',', '.'))) : undefined
    },
  })
}

export function useChoices(): Choices {
  const choices = inject(key, undefined)
  if (choices === undefined) throw new Error('useChoices() found none: call provideChoices() in the shell')
  return choices
}
