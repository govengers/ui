// The search of the palette: every word on every page, titles first. What waits on the desk opens
// there; any other document opens at the page it was found by.
import type { PaletteGroup } from '../../../../../ui/blocks/CommandPalette/palette'
import { standing, type Say } from '../library/facts'
import { me, personOf } from '../model/people'
import type { Id } from '../model/types'
import type { Words } from '../words'
import { live, type SearchHit } from '../world'

const shown = 8
/** What the last searches found, for the preview and for where a result leads. */
const found = new Map<Id, SearchHit & { q: string }>()
export const hitOf = (id: Id | undefined): (SearchHit & { q: string }) | undefined => (id === undefined ? undefined : found.get(id))
export const onDesk = ({ document }: SearchHit): boolean => document.folder === null || (document.state === 'inApproval' && (document.waitingFor ?? '').includes(personOf(me).name))

export function documentGroup(words: Words, t: Say): PaletteGroup {
  return {
    key: 'documents', label: t('documents.shell.documents'),
    async search(connection, text, signal) {
      const { hits, documents } = await connection.query(live.search, { q: text, limit: String(shown) }, { signal })
      for (const hit of hits) found.set(hit.document.id, { ...hit, q: text })
      return { total: documents, results: hits.map(({ document }) => ({ id: document.id, label: document.title, hint: [document.from, document.date && words.day(document.date)].filter(Boolean).join(', '), detail: standing(document, t, true)?.text })) }
    },
    all: (text) => ({ name: 'search', query: { q: text } }),
  }
}
