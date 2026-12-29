// What somebody has to know about an issue before they open it: what it waits for, who waits for it,
// who looks at it, that it takes longer than usual. Most say nothing, and that is why the others are
// seen. The card, the row and the page of an issue say it in the same words.
import { useI18n } from 'vue-i18n'
import type { IconName } from '../../../../../ui/Icon/icons'
import { useDirectory } from '../directory'
import type { Issue } from '../model'
import { useWords } from '../words'

export interface Standing { icon: IconName; text: string; /** Something holds it up; without it it is only said. */ tone?: 'warning' }

export function useStanding() {
  const { t, locale } = useI18n()
  const { me, firstNameOf } = useDirectory()
  const words = useWords()
  const span = (count: number | null): string => words.days(count ?? 0)
  /** Behind "for" and "ago", where German has another case. */
  const since = (count: number | null): string => words.ofDays(count ?? 0)
  const and = (ids: readonly string[]): string => new Intl.ListFormat(locale.value).format(ids)
  const say = (key: string, named: Record<string, unknown> = {}, count = 1): string => t(`projects.standing.${key}`, named, count)
  const mine = ({ status, reviewer }: Issue): boolean => status === 'review' && reviewer !== null && reviewer === me.value?.id
  const reviewed = (issue: Issue): string => (mine(issue) ? say('yours') : say('reviews', { name: firstNameOf(issue.reviewer) }))

  /** Who looks at it is said beside whatever else is: somebody waits for that person, too. */
  const both = (first: string, second: string): string => say('both', { first, second })

  /** One sentence for a card. */
  function of(issue: Issue): Standing | undefined {
    const { status, age, signs, waitsFor, holdsUp } = issue
    const long = signs.includes('long')
    const running = long && status === 'doing'
    const days = since(age)
    if (waitsFor.length > 0) {
      const waiting = say(running ? 'waitsLong' : mine(issue) ? 'waitsYours' : 'waits', { days, others: and(waitsFor) })
      const standing = holdsUp.length > 0 ? say('holdsToo', { standing: waiting, others: and(holdsUp) }) : waiting
      return { icon: 'ban', tone: 'warning', text: status === 'review' && !mine(issue) ? both(standing, reviewed(issue)) : standing }
    }
    if (holdsUp.length > 0 && status === 'review') return { icon: 'link', tone: 'warning', text: both(reviewed(issue), say('holds', { others: and(holdsUp) }, holdsUp.length)) }
    if (holdsUp.length > 0) return { icon: running ? 'clock' : 'link', tone: 'warning', text: say(running ? 'holdsLong' : 'holds', { days, others: and(holdsUp) }, holdsUp.length) }
    if (status === 'review') return long ? { icon: 'clock', tone: 'warning', text: say('reviewLong', { review: reviewed(issue), days }) } : { icon: 'eye', text: reviewed(issue) }
    return long ? { icon: 'clock', tone: 'warning', text: say('long', { days }) } : undefined
  }
  return {
    of,
    /** Several issues in words: "HW-88 and HW-91". */
    and,
    /** The one thing that weighs most, for a row. */
    shortOf(issue: Issue): Standing | undefined {
      const { age, signs, waitsFor, holdsUp } = issue
      if (waitsFor.length > 0) return { icon: 'ban', tone: 'warning', text: say('waits', { others: and(waitsFor) }) }
      if (holdsUp.length > 0) return { icon: 'link', tone: 'warning', text: say('holdsShort', { n: holdsUp.length }, holdsUp.length) }
      if (mine(issue)) return { icon: 'eye', text: say('yours') }
      return signs.includes('long') ? { icon: 'clock', tone: 'warning', text: say('already', { days: span(age) }) } : undefined
    },
    /** Where it stands, for the page of the issue: always something. */
    sentenceOf(issue: Issue): string {
      const told = of(issue)
      if (told !== undefined) return told.text
      switch (issue.status) {
        case 'doing': return issue.started === words.today.value ? say('begunToday') : say('long', { days: since(issue.age) })
        case 'done': return say('done', { day: words.day(issue.finished!), days: since(issue.age) })
        default: return say(issue.status)
      }
    },
  }
}
