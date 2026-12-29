// Words outside a component: the guided minute, and the assistant, who answers in the language of the page.
import { dateOf, dayOf, type Day } from './days'
import { messages } from './messages'
import { locales } from '../sample'

export const german = (): boolean => document.documentElement.lang.startsWith('de')
const language = (): 'en' | 'de' => (german() ? 'de' : 'en')
/** How the page writes it: 12 Feb. */
const locale = (): string => locales[language()]

/** A text of messages.ts by its key below `projects`; `count` chooses between "issues | issue | issues", as t does. */
export function told(key: string, named: Record<string, string | number> = {}, count = 1): string {
  const text = key.split('.').reduce<unknown>((within, part) => (within as Record<string, unknown>)[part], messages[language()].projects) as string
  const forms = text.split(' | ')
  const form = forms.length === 3 ? forms[Math.min(count, 2)]! : forms.length === 2 && count !== 1 ? forms[1]! : forms[0]!
  return form.replace(/\{(\w+)\}/g, (_, name: string) => String(named[name] ?? ''))
}
const whole = (count: number): number => (count === 1 ? 1 : 2)
const figure = (count: number): string => new Intl.NumberFormat(locale()).format(count)
/** "4 days", behind "of" and "with" as German has it there. */
export const toldDays = (count: number, of = false): string => told(of ? 'ofDays' : 'days', { n: figure(count) }, whole(count))
export const toldList = (names: readonly string[]): string => new Intl.ListFormat(locale()).format(names)
export const toldDate = (day: Day): string => new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short' }).format(dateOf(day))
/** "8 – 12 Feb". */
export const toldSpan = (start: Day, end: Day): string => new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short' }).formatRange(dateOf(start), dateOf(end))
/** "today", "tomorrow", else the date; `on`: in a sentence, "on 12 Feb". */
export function toldDay(day: Day, now: string, on = false): string {
  const away = Math.round((dateOf(day).getTime() - dateOf(dayOf(now)).getTime()) / 86_400_000)
  if (Math.abs(away) <= 1) return new Intl.RelativeTimeFormat(locale(), { numeric: 'auto' }).format(away, 'day')
  return on ? told('on', { day: toldDate(day) }) : toldDate(day)
}
