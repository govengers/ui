// What the list and the open part both say about a shortage, and what a fix is called.
import type { Words } from '../words'
import type { ShortageRow, ShownFix } from '../world/reads'

type Translate = (key: string, named?: Record<string, unknown>) => string

/** "Up to 50 pcs short from 15 Jan": how much, and since when. */
export const missingOf = ({ lasts, grows, short, unit, day }: ShortageRow, t: Translate, words: Words): string =>
  t(`erp.shortages.${grows ? 'grows' : lasts ? 'from' : 'on'}`, { quantity: words.quantity(short, unit), day: words.day(day) })

/** "Assemble MO-2215 a day later". */
export const titleOf = ({ key, data }: ShownFix, t: Translate, words: Words): string =>
  words.say(`erp.fix.${key}`, { ...data, verb: t(`erp.opVerb.${String(data['op'] ?? 'saw')}`) }, key === 'later' ? Number(data['by']) : undefined)
