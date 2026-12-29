// The settings read out loud: sentences that say what tells you something, when, and what does not. A
// part that changed is tinted where it stands, so one hears what a choice did.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { rulesOf } from '../../commands/settings'
import { isMine } from '../../derive/places'
import { state } from '../../state'
import { on } from '../../time'
import type { Id, Level } from '../../types'
import { useWords } from '../../words'

/** Runs of days that follow one another: 1 2 3 4 5 7 is [1, 5] and [7, 7]. */
function runsOf(days: readonly number[]): [number, number][] {
  const runs: [number, number][] = []
  for (const day of [...days].sort()) {
    const last = runs.at(-1)
    if (last !== undefined && last[1] === day - 1) last[1] = day
    else runs.push([day, day])
  }
  return runs
}

export function useAloud() {
  const { t, locale } = useI18n()
  const words = useWords()

  const list = (names: readonly string[]): string => new Intl.ListFormat(locale.value, { type: 'conjunction' }).format(names)
  /** "Mon": the 18th was one. */
  const dayName = (day: number, weekday: 'short' | 'long' = 'short'): string => new Intl.DateTimeFormat(locale.value, { weekday }).format(new Date(on(17 + day, '12:00')))
  /** "Mon to Fri", "Mon, Wed and Sat to Sun", "every day". */
  const daysAloud = (days: readonly number[]): string => (days.length === 7
    ? t('chat.notifications.aloud.everyDay')
    : list(runsOf(days).flatMap(([first, last]) => (last - first > 1 ? t('chat.notifications.aloud.run', { first: dayName(first), last: dayName(last) }) : first === last ? dayName(first) : [dayName(first), dayName(last)]))))

  /** Your conversations in this workspace that have a rule of their own, by what it says. One you left keeps its rule for when you come back, unseen. */
  const own = computed(() => Object.entries(rulesOf().levels).filter(([id]) => state.conversations[id]?.workspace === state.workspace && isMine(state, id)) as [Id, Level][])
  const sentences = computed(() => {
    const { about, hours: [from, to], days, words: listened, through } = rulesOf()
    const at = (level: Level): string[] => own.value.filter(([, each]) => each === level && each !== about).map(([id]) => words.where(id))
    const said = (key: string, names: readonly string[], extra: Record<string, unknown> = {}): string => (names.length === 0 ? '' : t(`chat.notifications.aloud.${key}`, { names: list(names), ...extra }, names.length))
    const when = t('chat.notifications.aloud.when', { days: daysAloud(days), from, to })
    const counts = (key: string): string => said(key, listened, { words: list(listened.map((word) => t('chat.notifications.why.word', { word }))) })
    const loud = { all: said('channelsAll', at('all')), addressed: said('channelsAddressed', at('addressed')) }
    const parts: [key: string, text: string][] = [
      ['about', t(`chat.notifications.aloud.${about}`)],
      // Nothing has no hours, but a channel that is louder does.
      ...(about === 'none' ? [] : [['when', when] as [string, string]]),
      ['words', about === 'addressed' ? counts('words') : ''],
      ['all', loud.all], ['addressed', loud.addressed],
      ...(about === 'none' && (loud.all || loud.addressed) ? [['when', when] as [string, string]] : []),
      // A channel that tells what is meant for you listens to your words, whatever the general rule is.
      ['wordsThere', loud.addressed ? counts('wordsThere') : ''],
      ['none', said('channelsNone', at('none'))],
      ['through', said('through', through.map(words.short))],
    ]
    const spoken = parts.filter(([, text]) => text !== '')
    // The hours belong to the sentence before them.
    return spoken.map(([key, text], index) => ({ key, text: `${text}${spoken[index + 1]?.[0] === 'when' ? ',' : '.'}` }))
  })
  /** Who and what still tells you something when the general rule is Nothing: "what Seun sends you and what #deliveries tells you". */
  const except = computed(() => {
    const some = (key: string, names: readonly string[]): string[] => (names.length === 0 ? [] : [t(`chat.notifications.aloud.${key}`, { names: list(names) }, names.length)])
    return list([...some('butPeople', rulesOf().through.map(words.short)), ...some('butChannels', own.value.filter(([, level]) => level !== 'none').map(([id]) => words.where(id)))])
  })
  return { sentences, daysAloud, dayName, own, except, list }
}
