// The sentence a reason begins with: what the newer version says in this place, in its own words. A clause that
// got a second paragraph is not "new", and "twelve" is no quote of "twelve months".
import { useI18n } from 'vue-i18n'
import type { DiffChange } from '../../../../../ui/blocks/Diff/diff'
import type { Change } from '../rules/compare'

/** Longer than that nobody quotes a passage: then it is only named. */
const longest = 400

/** `open`: the change as the comparison shows it, for its name and its whole sentences; `change`: the words of it. */
export function useQuote(): (open: DiffChange, change: Change, to: number) => string {
  const { t } = useI18n()
  return ({ title, rows }, { kind, places }, to) => {
    const text = (key: string, named: Record<string, unknown> = {}): string => t(`documents.compare.quote.${key}`, { title, to, ...named })
    const whole = (side: 'before' | 'after'): string => rows.flatMap((row) => (row.kind === 'same' || row[side] === undefined || row[side].heading ? [] : [row[side].text])).join(' ')
    const [was, now] = [whole('before'), whole('after')]
    const said = places.map(({ before, after, lead, tail }): [string, string] => [[lead, before, tail].filter(Boolean).join(' '), [lead, after, tail].filter(Boolean).join(' ')])
    // A few words that made way for a few others; a passage of its own is quoted as it stands there.
    if (kind === 'changed' && places.every(({ before, after }) => before && after && !`${before} ${after}`.includes('. ') && before.length + after.length < 120)) return text('changed', { what: said.map(([before, after]) => text('became', { was: before, now: after })).join(', ') })
    if (Math.max(was.length, now.length) > longest) return text('reworded')
    return now === '' ? text('removed', { was }) : text(kind === 'added' ? 'added' : 'says', { now })
  }
}
