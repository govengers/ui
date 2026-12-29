// What becomes of a document when somebody wishes for something: the next version and the sentence that
// says what is new, or what can be done with such a document. The wish is matched by its words.
import { english, german, phone, rule, strongest } from '../data/notice'
import { atRisk, riskSum, saturday } from '../data/saturday'
import type { Doc, DocKind } from '../model'
import { fuelTable, plainOf, readFuelTable, readRiskTable, riskTable, wordsIn, type Column } from './documents'

export type Revised = { markdown: string; what: string; text: string } | { cannot: string }
interface Wish { text: string; passage: string | undefined; /** In which part of the document it was marked. */ part: number | undefined; markdown: string }

const has = (text: string, words: string): boolean => new RegExp(words, 'i').test(text)
const wantsShort = 'short|brief|half|kürz|knapp'
const wantsOut = 'take (it |this |that )?out|leave (it |this |that )?out|remove|delete|drop|without|streich|entfern|\\bweg\\b|ohne'
/** Wishes a question is not: what is typed in the conversation itself changes the last document only when it sounds like one. */
export const soundsLikeAWish = (text: string): boolean => has(text, `^(make|add|take|leave|remove|delete|drop|only|show|put|mach|füge|nimm|nur)\\b|^(and )?without|${wantsShort}`)

/** Another version has it, or says that nothing changed. */
export function revise({ kind, versions }: Pick<Doc, 'kind' | 'versions'>, wish: string, passage?: string, part?: number): Revised {
  const { markdown, n } = versions.at(-1)!
  const revised = byKind[kind]({ text: wish, passage: passage?.trim() || undefined, part, markdown })
  if ('cannot' in revised) return revised
  if (revised.markdown === markdown) return { cannot: 'It says that already, so there is no new version.' }
  if (!saysSomething(revised.markdown)) return { cannot: 'Nothing would be left of it, so I left it as it is.' }
  return { ...revised, text: `Version ${n + 1} ${revised.text}` }
}

/** More than a heading and a line across. */
const saysSomething = (markdown: string): boolean => markdown.split('\n\n').some((part) => part !== rule && !/^(#.*|\*\*[^*]+\*\*)$/.test(part) && plainOf(part) !== '')

/** What one may wish for of each kind, in the order it is of use; the words are what somebody would type. */
const examples: Record<DocKind, Record<string, string>> = {
  risk: { guests: 'add the guests', only: 'only the ones at risk', ship: 'add the ship' },
  fuel: { percent: 'add percentages', cost: 'add the cost of a month' },
  notice: { german: 'only in German', phone: 'add a phone number', short: 'make it shorter' },
  text: { short: 'make it shorter' },
}
/** The first of them that would still change something; undefined when all of it has been done. */
export const exampleFor = (doc: Pick<Doc, 'kind' | 'versions'>): string | undefined => Object.entries(examples[doc.kind]).find(([, wish]) => !('cannot' in revise(doc, wish)))?.[0]

const byKind: Record<DocKind, (wish: Wish) => Revised> = {
  risk({ text, markdown }) {
    const table = readRiskTable(markdown)
    const out = has(text, wantsOut)
    if (has(text, 'only|just|\\bnur\\b') && has(text, 'risk|unsicher|gefähr')) return { markdown: riskTable({ ...table, sailings: atRisk.map(({ sailing }) => sailing) }), what: 'Only the sailings at risk', text: `shows the ${atRisk.length} sailings at risk alone.` }
    if (has(text, '\\ball\\b') && has(text, 'sailing')) return { markdown: riskTable({ ...table, sailings: saturday.map(({ sailing }) => sailing) }), what: 'All sailings again', text: `shows all ${saturday.length} sailings of the day.` }
    const asked = ([['guests', 'guest|people|passenger|gäste'], ['cars', 'cars?\\b|vehicle|autos?\\b'], ['ship', 'ships?\\b|vessel|schiff'], ['bookings', 'booking|buchung']] as const).filter(([, words]) => has(text, words)).map(([column]) => column)
    if (asked.length === 0) return { cannot: 'I left the table as it is. I can add the guests, the cars or the ship, take a column out, or show the sailings at risk alone.' }
    const columns = out ? table.columns.filter((column) => !asked.includes(column as never)) : [...new Set<Column>([...table.columns, ...asked])]
    const names = asked.map((column) => `the ${column}`).join(' and ')
    const counted = asked.flatMap((column) => (column === 'ship' ? [] : [`${riskSum(column)} ${column}`]))
    return { markdown: riskTable({ ...table, columns }), what: `${out ? 'Without' : 'With'} ${names}`, text: out ? `does without ${names}.` : `has ${names}${counted.length > 0 ? `: ${counted.join(' and ')} on the ${atRisk.length} sailings at risk` : ''}.` }
  },
  fuel({ text, markdown }) {
    const table = readFuelTable(markdown)
    if (has(text, 'change|percent|%|difference|veränder|prozent')) return { markdown: fuelTable({ ...table, change: !has(text, wantsOut) }), what: 'With the change in percent', text: 'says beside each month by how much the price moved.' }
    if (has(text, 'cost|month|litre|euro|kost')) return { markdown: fuelTable({ ...table, cost: !has(text, wantsOut) }), what: 'With the cost of a month', text: 'says what our usual 23,000 litres cost at each price.' }
    return { cannot: 'I left it as it is. I can add the change in percent, or what 23,000 litres cost at each price.' }
  },
  notice(wish) {
    const { text, markdown, passage } = wish
    const marked = withoutPassage(wish)
    if (marked !== undefined) return marked
    const parts = markdown.split('\n\n')
    if (has(text, 'phone|number|call|telefon|nummer')) {
      const numberless = (some: string[]): string[] => some.filter((part) => !Object.values(phone).includes(part))
      const without = numberless(parts)
      if (has(text, wantsOut)) return without.length === parts.length ? { cannot: 'There is no phone number in it, so I left it as it is.' } : { markdown: without.join('\n\n'), what: 'Without the number of the counter', text: 'does without the number of the counter.' }
      const cut = parts.indexOf(rule)
      const [one, two] = cut < 0 ? [parts, []] : [parts.slice(0, cut), parts.slice(cut)]
      const isGerman = german.some(({ long, short }) => one.includes(long) || one.includes(short))
      const withPhone = [...numberless(one), isGerman ? phone.german : phone.english, ...numberless(two), ...(two.length > 0 ? [phone.german] : [])]
      return { markdown: withPhone.join('\n\n'), what: 'With the number of the counter', text: 'names the counter at Ormsund with its number and its hours.' }
    }
    if (has(text, `${wantsOut}|only|just|\\bnur\\b`) && has(text, 'german|english|deutsch|englisch')) {
      const cut = parts.indexOf(rule)
      const wantsEnglish = has(text, 'only|just|\\bnur\\b') ? has(text, 'english|englisch') : has(text, 'german|deutsch')
      const kept = cut < 0 ? parts : wantsEnglish ? parts.slice(0, cut) : parts.slice(cut + 1)
      return { markdown: kept.join('\n\n'), what: wantsEnglish ? 'In English alone' : 'In German alone', text: `is in ${wantsEnglish ? 'English' : 'German'} alone.` }
    }
    if (has(text, wantsShort)) {
      const all = [...english, ...german]
      const shorter = parts.map((part, at) => (isMeant(wish, at) ? all.find(({ long }) => long === part)?.short ?? part : part)).join('\n\n')
      return { markdown: shorter, what: passage === undefined ? 'Shorter' : 'One passage shorter', text: `has ${wordsIn(shorter)} words instead of ${wordsIn(markdown)}.${markdown.includes(`${strongest} m/s`) && !shorter.includes(`${strongest} m/s`) ? ' It no longer says how strong the wind gets.' : ''}` }
    }
    return { cannot: 'I left it as it is. I can make all of it or one passage shorter, take a passage out, or add the number of the counter.' }
  },
  text(wish) {
    const { text, markdown } = wish
    if (has(text, wantsShort)) {
      const shorter = markdown.split('\n\n').map((part) => (part.startsWith('|') || part.startsWith('-') ? part : (part.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? part))).join('\n\n')
      return { markdown: shorter, what: 'Shorter', text: `keeps the first sentence of every paragraph: ${wordsIn(shorter)} words instead of ${wordsIn(markdown)}.` }
    }
    return withoutPassage(wish) ?? { cannot: 'I left it as it is. I can make it shorter, or take a passage out that you have marked.' }
  },
}

const flat = (text: string): string => text.replace(/\s+/g, ' ').trim()
/** Which part of a document it is that reads like this on the page. */
export function partOf(markdown: string, words: string): number | undefined {
  const at = markdown.split('\n\n').findIndex((part) => flat(plainOf(part)) === flat(words))
  return at < 0 ? undefined : at
}
/** Whether what somebody marked on the page lies in this part, or this part in it. */
export function touches(part: string, passage: string): boolean {
  const [plain, marked] = [flat(plainOf(part)), flat(passage)]
  return plain !== '' && (plain.includes(marked) || marked.includes(plain) || passage.split('\n').some((line) => flat(line).length > 3 && plain.includes(flat(line))))
}
/** The part it was marked in, as long as the words stand there; else wherever they stand. */
function isMeant({ passage, part, markdown }: Wish, at: number): boolean {
  if (passage === undefined) return true
  const parts = markdown.split('\n\n')
  return part !== undefined && touches(parts[part] ?? '', passage) ? at === part : touches(parts[at]!, passage)
}
function withoutPassage(wish: Wish): Revised | undefined {
  const { text, passage, markdown } = wish
  if (passage === undefined || !has(text, wantsOut)) return undefined
  const kept = markdown.split('\n\n').flatMap((part, at) => {
    if (!isMeant(wish, at)) return [part]
    const left = flat(part.replace(flat(passage), ''))
    return left === flat(part) || plainOf(left) === '' ? [] : [left]
  })
  // A line across has something on both of its sides.
  const inner = kept.filter((part, at) => part !== rule || (at > 0 && at < kept.length - 1))
  return { markdown: inner.join('\n\n'), what: 'Without one passage', text: `does without "${flat(passage).slice(0, 60)}${flat(passage).length > 60 ? '…' : ''}".` }
}
