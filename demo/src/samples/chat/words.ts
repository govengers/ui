// Rows as words, in the visitor's language: when something was, where it stands, why it waits.
import { useI18n } from 'vue-i18n'
import { formatDateTime, formatNumber } from '../../../../ui/format'
import { sections } from './data/channels'
import { replacedBy, revisionOf } from './derive/files'
import { labelOf } from './derive/search'
import { minutesOf } from './derive/talks'
import { firstName, sentencesOf } from './derive/text'
import { personOf, threadTitle } from './derive/places'
import type { Entry, Reason } from './derive/catchup'
import { state } from './state'
import { dateOf, daysBefore, momentOf } from './time'
import type { Conversation, Decision, FileItem, Id, Message, Moment, Outcome, Place } from './types'

export function useWords() {
  const { t, locale } = useI18n()
  const now = (): Moment => momentOf(Date.now())
  const format = (moment: Moment, options: Intl.DateTimeFormatOptions): string => formatDateTime(dateOf(moment), locale.value, options)

  /** "07:31" */
  const clock = (moment: Moment): string => format(moment, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  /** "Fri 22 Jan" */
  const day = (moment: Moment): string => format(moment, { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '')
  /** "2 June 2026" */
  const date = (moment: Moment): string => format(moment, { day: 'numeric', month: 'long', year: 'numeric' })
  /** In a list: "08:41", "Yesterday", "Fri", "11 Jan". */
  function when(moment: Moment, today: Moment = now()): string {
    const days = daysBefore(moment, today)
    if (days === 0) return clock(moment)
    if (days === 1) return t('chat.day.yesterday')
    return format(moment, days > 0 && days < 7 ? { weekday: 'short' } : { day: 'numeric', month: 'short' })
  }
  /** The same behind a name: "You, yesterday". */
  const after = (moment: Moment): string => (daysBefore(moment, now()) === 1 ? when(moment).toLocaleLowerCase(locale.value) : when(moment))
  /** In a sentence: "today at 16:00", "Mon 25 Jan at 08:00". */
  function at(moment: Moment): string {
    const days = daysBefore(moment, now())
    const near = { '-1': 'tomorrowAt', 0: 'todayAt', 1: 'yesterdayAt' }[days]
    return t(`chat.day.${near ?? 'dayAt'}`, { time: clock(moment), day: day(moment) })
  }
  /** Of what somebody did: "at 08:52" when that was today. */
  const done = (moment: Moment): string => (daysBefore(moment, now()) === 0 ? t('chat.day.justAt', { time: clock(moment) }) : at(moment))
  /** The same where nothing stands before it: "Today at 16:00". */
  const begin = (text: string): string => text.charAt(0).toLocaleUpperCase(locale.value) + text.slice(1)
  /** A deadline or a time close by: "10:00", "tomorrow at 07:30", "Fri 22 Jan 12:00". */
  function by(moment: Moment): string {
    const days = daysBefore(moment, now())
    return days === 0 ? clock(moment) : Math.abs(days) === 1 ? at(moment) : `${day(moment)} ${clock(moment)}`
  }
  /** "1,840.00 EUR", as the firm writes it. */
  const money = (cents: number): string => `${formatNumber(cents / 100, locale.value, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}\u00A0EUR`

  /** "2.4 MB" */
  const size = (file: FileItem): string => `${formatNumber(file.tenths / 10, locale.value, { minimumFractionDigits: 1 })}\u00A0MB`

  /** "Matteo Brisk, yesterday at 14:05": who sent a file and when. */
  const fromWhen = (file: FileItem): string => [who(file.from), at(file.at)].join(', ')

  /** Which one counts, where there are several: "valid", "replaced by rev D". Of a paper without versions nothing is said. */
  function standing(file: FileItem): string | undefined {
    const newer = replacedBy(state, file.id)
    if (newer !== undefined) return t('chat.search.replaced', { revision: revisionOf(newer) ?? '' })
    return file.replaces === undefined ? undefined : t('chat.search.valid')
  }

  const where = (conversation: Id): string => labelOf(state, conversation)
  /** The same behind its icon, which is the sign already. */
  const named = (id: Id): string => { const at = state.conversations[id]; return at?.kind === 'channel' ? at.name : where(id) }
  /** A heading of your list: yours as you wrote it, the one a new channel comes under in the language of the page. */
  const heading = (section: string): string => (section === sections.rest ? t('chat.channels.title') : section)
  const who = (id: Id): string => (id === state.me ? t('chat.person.you') : personOf(state, id).name)
  const short = (id: Id): string => (id === state.me ? t('chat.person.you') : firstName(personOf(state, id)))
  /** What a thread led to: "Approved: Order the pane", or what was said. */
  const settled = ({ text, status }: Pick<Outcome, 'text' | 'status'>): string => (status === undefined ? text : t(`chat.outcome.${status}`, { text }))
  /** Who waits for whose answer until when: "Petra asks you to approve 1,840.00 EUR by 10:00". */
  function asked({ from, decision }: Message & { decision: Decision }): string {
    const { of, amount, until } = decision
    const names = { name: short(from), who: short(of), time: by(until) }
    if (of !== state.me) return t('chat.asked.somebody', names)
    return amount === undefined ? t('chat.asked.you', names) : t('chat.asked.youMoney', { ...names, amount: money(amount) })
  }
  /** What it costs and who answers until when: "1,840.00 EUR, your answer by 10:00". */
  const wanted = ({ of, until, amount }: Pick<Decision, 'of' | 'until' | 'amount'>): string =>
    [amount === undefined ? undefined : money(amount), t(of === state.me ? 'chat.about.yours' : 'chat.about.theirs', { name: who(of), time: by(until) })].filter(Boolean).join(', ')
  /** The question with its price, behind who puts it: "Petra: Order the pane, 1,840.00 EUR". */
  const puts = ({ from, decision: { title, amount } }: Message & { decision: Decision }): string => t('chat.person.says', { name: short(from), text: amount === undefined ? title : `${title}, ${money(amount)}` })
  /** What a place is called: the thread's title, the person, "#drawings". */
  const titleOf = (place: Place): string => (place.thread === undefined ? where(place.conversation) : threadTitle(state, place.thread) || t('chat.talk.deleted'))

  /** What the composer says about who reads it. `first`: nobody has written there yet, so it is no reply. */
  function readers(conversation: Conversation | undefined, thread: boolean, first = false): string {
    if (conversation === undefined) return ''
    if (thread) return t('chat.talk.reply')
    return t(conversation.kind === 'direct' && !first ? 'chat.talk.replyTo' : 'chat.talk.write', { name: where(conversation.id) })
  }

  /** A message as one line of running text, where a list has no room for a table: else the question it asks, its files, how long a talk was. */
  function line({ text, decision, files, call }: Message): string {
    const talk = (): string => { const n = minutesOf(call!.seconds); return [t('chat.huddle.was', { n }, n), ...sentencesOf(call!.notes)].join('. ') }
    return sentencesOf(text).join(' ') || decision?.title || files?.map((id) => state.files[id]?.name).filter(Boolean).join(', ') || (call === undefined ? '' : talk())
  }

  /** Why it waits: "Asks you to approve 1,840.00 EUR by 10:00". */
  function why(reason: Reason): string {
    switch (reason.kind) {
      case 'decide': return reason.amount === undefined ? t('chat.reason.decideOnly', { time: by(reason.until) }) : t('chat.reason.decide', { amount: money(reason.amount), time: by(reason.until) })
      case 'asks': return reason.question
      case 'named': return t('chat.reason.named')
      case 'direct': return t(reason.guest ? 'chat.reason.directGuest' : 'chat.reason.direct', reason.count)
      case 'returned': return t('chat.reason.returned', { when: at(reason.at) })
      case 'kept': return reason.at === undefined ? t('chat.reason.keptOpen') : t('chat.reason.kept', { when: at(reason.at) })
      case 'answered': return t('chat.reason.answered', { when: done(reason.at) })
      case 'expired': return t('chat.reason.expired', { time: by(reason.at) })
      case 'decided': return t(`chat.reason.${reason.status}`, { when: done(reason.at) })
    }
  }
  /** What the entry is about, for a toast: "Showcase 7: side panel cracked in transit". */
  const aboutOf = (entry: Pick<Entry, 'place' | 'item' | 'person'>): string => (entry.item.message !== undefined ? entry.person.name : titleOf(entry.place))

  return { now, clock, day, date, when, after, at, begin, by, money, size, fromWhen, standing, where, named, heading, who, short, settled, asked, wanted, puts, titleOf, readers, line, why, aboutOf }
}
export type Words = ReturnType<typeof useWords>
