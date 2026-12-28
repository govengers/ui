// The search of the palette: every word on every page, titles first. What waits on the desk opens
// there; any other document opens to be read, with the words that were looked for marked.
import type { PaletteGroup } from '../../../../../ui/blocks/CommandPalette/palette'
import { me, personOf } from '../model/people'
import type { Id } from '../model/types'
import type { Words } from '../words'
import { live, type SearchHit } from '../world'

const shown = 8
/** What the last searches found, for the preview and for where a result leads. */
const found = new Map<Id, SearchHit>()
export const hitOf = (id: Id | undefined): SearchHit | undefined => (id === undefined ? undefined : found.get(id))
export const onDesk = ({ document }: SearchHit): boolean => document.folder === null || (document.state === 'inApproval' && (document.waitingFor ?? '').includes(personOf(me).name))

export function documentGroup(label: string, words: Words): PaletteGroup {
  return {
    key: 'documents', label,
    async search(connection, text, signal) {
      const { hits } = await connection.query(live.search, { q: text }, { signal })
      const first = text.trim().toLowerCase()
      const named = ({ document }: SearchHit): number => Number(document.title.toLowerCase().includes(first) || document.from.toLowerCase().includes(first))
      const best = [...hits].sort((one, other) => named(other) - named(one)).slice(0, shown)
      for (const hit of best) found.set(hit.document.id, hit)
      return best.map(({ document }) => ({ id: document.id, label: document.title, hint: [document.from, document.date && words.day(document.date)].filter(Boolean).join(', ') }))
    },
  }
}
