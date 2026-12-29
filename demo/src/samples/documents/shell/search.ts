// The search of the palette: every word on every page, titles first. A document that is found by its
// name and waits on the desk opens there; any other opens at the passage it was found by.
import type { PaletteGroup, PaletteResult, RecentPick } from '../../../../../ui/blocks/CommandPalette/palette'
import type { DocumentPlace } from '../document/address'
import { standing, type Say } from '../library/facts'
import { me, personOf } from '../model/people'
import type { Id } from '../model/types'
import { hasWords, wordsOf } from '../rules/search'
import { excerptOf, placeOf } from '../search/excerpt'
import type { Words } from '../words'
import { live, type SearchHit, type ShownDocument } from '../world'

const shown = 8
/** A result, and where in it the words stand. It goes along into what was picked last: that opens where it was opened. */
interface Found extends PaletteResult { place: DocumentPlace; onDesk: boolean; query: string }
/** The documents the searches found, for the preview. */
const found = new Map<Id, ShownDocument>()
export function foundIn(pick: RecentPick | undefined): { document: ShownDocument; place: DocumentPlace; query: string } | undefined {
  const document = pick && found.get(pick.id)
  const { place = {}, query = '' } = (pick ?? {}) as Partial<Found>
  return document && { document, place, query }
}
/** After a reload the documents are not here yet, and the place still is. */
export const placeIn = (pick: RecentPick): { place: DocumentPlace; onDesk: boolean } => ({ place: (pick as Partial<Found>).place ?? {}, onDesk: (pick as Partial<Found>).onDesk ?? false })
const waits = ({ document }: SearchHit): boolean => document.folder === null || (document.state === 'inApproval' && (document.waitingFor ?? '').includes(personOf(me).name))

export function documentGroup(words: Words, t: Say): PaletteGroup {
  return {
    key: 'documents', label: t('documents.shell.documents'),
    async search(connection, text, signal) {
      const { hits, documents } = await connection.query(live.search, { q: text, limit: String(shown) }, { signal })
      return {
        total: documents,
        results: hits.map((hit): Found => {
          const { document, passages: [passage] } = hit
          found.set(document.id, document)
          const named = hasWords(`${document.title} ${document.from}`, null, wordsOf(text))
          return {
            id: document.id, label: document.title, hint: [document.from, document.date && words.day(document.date)].filter(Boolean).join(', '), detail: standing(document, t, true)?.text,
            // Found by what it says: the sentence tells why, and where.
            also: passage && !named ? [excerptOf(passage, 24).map((run) => run.text).join('')] : [],
            place: placeOf(passage, text), onDesk: named && waits(hit), query: text,
          }
        }),
      }
    },
    all: (text) => ({ name: 'search', query: { q: text } }),
  }
}
