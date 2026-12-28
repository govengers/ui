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
      const { hits, documents } = await connection.query(live.search, { q: text, limit: String(shown) }, { signal })
      for (const hit of hits) found.set(hit.document.id, hit)
      return { total: documents, results: hits.map(({ document }) => ({ id: document.id, label: document.title, hint: [document.from, document.date && words.day(document.date)].filter(Boolean).join(', ') })) }
    },
    all: (text) => ({ name: 'search', query: { q: text } }),
  }
}
/** The words as they stand in the first passage, to look for them in the document. */
export const firstFound = ({ passages: [first] }: Pick<SearchHit, 'passages'>): string | undefined => (first?.marks[0] ? first.text.slice(...first.marks[0]) : undefined)
