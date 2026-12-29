// The search of the palette: every word on every page, titles first. A document that is found by its
// name and waits on the desk opens there; any other opens at the passage it was found by.
import { shallowReactive } from 'vue'
import type { LiveConnection } from '@/api/runtime'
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
/** The documents the searches found, for the preview, and the version that counts while another waits. */
const known = shallowReactive(new Map<Id, Pick<SearchHit, 'document' | 'agreed'>>())
export function foundIn(pick: RecentPick | undefined): { found: ShownDocument; place: DocumentPlace; query: string } | undefined {
  const hit = pick && known.get(pick.id)
  const { place = {}, query = '' } = (pick ?? {}) as Partial<Found>
  if (hit === undefined) return undefined
  const { document, agreed } = hit
  return { found: agreed && place.version === agreed.number ? { ...document, paper: agreed.paper, file: agreed.file ?? null } : document, place, query }
}
/** What was picked last may be decided, changed or destroyed since: it is asked for. One that is gone has no preview. */
export async function recall(connection: LiveConnection, id: Id): Promise<void> {
  const data = await connection.query(live.document, { id }).catch(() => undefined)
  if (data === undefined) known.delete(id)
  else known.set(id, { document: data.document, agreed: data.versions.find(({ number }) => number === data.document.inForce) })
}
export const placeIn = (pick: RecentPick): { place: DocumentPlace; onDesk: boolean } => ({ place: (pick as Partial<Found>).place ?? {}, onDesk: (pick as Partial<Found>).onDesk ?? false })
/** One that was picked before may have been decided since: then its own page is the place for it. */
export const liesOnDesk = (connection: LiveConnection, id: Id): Promise<boolean> => connection.query(live.desk, {}).then(({ items }) => items.some(({ document }) => document.id === id), () => false)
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
          // An invoice that came twice is told apart by its number, also among those that were picked last.
          const twice = hits.some(({ document: other }) => other.id !== document.id && other.title === document.title && other.from === document.from && other.date === document.date)
          known.set(document.id, hit)
          const named = hasWords(`${document.title} ${document.from}`, null, wordsOf(text))
          const onDesk = named && waits(hit)
          // Of a contract somebody finds a sentence in, the first thing to know is which version counts.
          const state = !named && document.inForce !== null ? t('documents.search.inForce', { n: document.inForce }) : standing(document, t, true)?.text
          return {
            id: document.id, label: document.title, hint: [document.from, document.date && words.day(document.date), twice && document.id].filter(Boolean).join(', '),
            // Enter leads there and not to the page: that is said before it is pressed.
            detail: onDesk ? t(`documents.shell.${document.folder === null ? 'fileThere' : 'decideThere'}`) : state ?? (named || !document.date ? undefined : words.day(document.date)),
            // Found by what it says: the sentence tells why, and whose it is, for ten papers say the same.
            also: passage && !named ? [`${document.from ? `${document.from}: ` : ''}${excerptOf(passage, 24).map((run) => run.text).join('')}`] : [],
            place: placeOf(passage, text), onDesk, query: text,
          }
        }),
      }
    },
    all: (text) => ({ name: 'search', query: { q: text } }),
  }
}
