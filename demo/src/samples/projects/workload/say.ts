// The workload in two sentences: where it does not fit first, and what comes after that. The heading, the
// moves in the hand and the suggestion all go through here, so that they cannot say different things.
import { useI18n } from 'vue-i18n'
import { useDirectory } from '../directory'
import { effortOf } from '../rules/issues'
import { oversIn, type Over, type Workload } from '../rules/load'
import { useWords } from '../words'

export function useLoadWords(): (load: Workload) => { title: string; text: string } {
  const { t, locale } = useI18n()
  const { firstNameOf } = useDirectory()
  const words = useWords()
  const list = (names: readonly string[]): string => new Intl.ListFormat(locale.value, { type: 'conjunction' }).format(names)

  /** "Tomasz and Priya have more this week than fits", "Leyla is away next week and has 2 days planned". */
  function sentence(overs: readonly Over[], week: string): string {
    const names = list(overs.map(({ person }) => firstNameOf(person.id)))
    const about = { names, n: overs.length, week: words.week(week) }
    if (overs.every(({ free }) => free === 0)) return t('projects.workload.away', { ...about, days: words.days(overs.reduce((sum, { days }) => sum + days, 0)) }, overs.length)
    return overs.length > 3 ? t('projects.workload.many', about) : t('projects.workload.over', about, overs.length)
  }
  /** The sums say nothing of what nobody has estimated. */
  const blankIn = (load: Workload): string[] => {
    const { blank } = effortOf(load.rows.flatMap(({ cells }) => cells.flatMap(({ issues }) => issues)))
    return blank === 0 ? [] : [t('projects.workload.blank', { n: blank }, blank)]
  }
  return (load) => {
    const overs = oversIn(load)
    const said = load.weeks.flatMap(({ week }, index) => (overs[index]!.length > 0 ? [sentence(overs[index]!, week)] : []))
    const [title, ...then] = said
    if (title !== undefined) return { title, text: [...(then.length > 0 ? then.map((each) => `${each}.`) : [t(overs[0]!.length > 0 ? 'projects.workload.fitsLater' : 'projects.workload.fitsNow')]), ...blankIn(load)].join(' ') }
    const free = (index: number): string => words.days(load.rows.reduce((sum, { cells }) => sum + Math.max(0, (cells[index]?.free ?? 0) - (cells[index]?.days ?? 0)), 0))
    const nothing = load.rows.every(({ cells }) => cells.every(({ issues }) => issues.length === 0))
    return { title: t(nothing ? 'projects.workload.nothing' : 'projects.workload.fits'), text: [t('projects.workload.free', { now: free(0), next: free(1) }), ...blankIn(load)].join(' ') }
  }
}
