// What can be done with documents in the library, with one of them or with many: each is one call and one
// step of the way back.
import { useI18n } from 'vue-i18n'
import { toast } from '../../../../../ui/Toast/toast'
import { pathText } from '../model/folders'
import type { Id } from '../model/types'
import { useCommand } from '../useCommand'
import { calls, type FolderRow, type ShownDocument } from '../world'
import { folderPlace } from './address'

export interface Shelf {
  move(documents: readonly Id[], folder: Id): Promise<boolean>
  tag(documents: readonly Id[], add: string[], remove: string[]): Promise<boolean>
  trash(documents: readonly Id[]): Promise<boolean>
  restore(documents: readonly Id[]): Promise<boolean>
  /** "Service December 2026", or "3 documents". */
  about(documents: readonly Id[]): string
}
/** `known`: a document by its id, for its name. `left`: these are on their way out of the list. */
export function useShelf(known: (id: Id) => ShownDocument | undefined, folders: () => readonly FolderRow[], left: (documents: readonly Id[]) => void = () => undefined): Shelf {
  const { t } = useI18n()
  const { run } = useCommand()
  const one = (id: Id | undefined): ShownDocument | undefined => (id === undefined ? undefined : known(id))
  const about = (documents: readonly Id[]): string => (documents.length === 1 && one(documents[0])?.title) || t('documents.library.documents', { n: documents.length }, documents.length)
  const leaves = async (documents: readonly Id[], command: Promise<boolean>): Promise<boolean> => {
    const went = await command
    if (went) left(documents)
    return went
  }
  return {
    about,
    async move(documents, folder) {
      const path = pathText(folders(), folder)
      const away = documents.filter((id) => known(id)?.folder !== folder)
      if (away.length === 0) {
        toast({ message: t('documents.library.wasThere', { what: about(documents), folder: path }) })
        return false
      }
      const text = t(away.length === documents.length ? 'documents.library.moved' : 'documents.library.movedSome', { what: about(away), folder: path })
      return leaves(documents, run({ text, link: { text: path, to: folderPlace(folder, {}, away[0]) }, call: calls.moveDocuments, params: {}, body: { documents: away, folder } }))
    },
    tag: (documents, add, remove) => run({ text: t('documents.library.tagged', { what: about(documents) }), call: calls.tagDocuments, params: {}, body: { documents: [...documents], add, remove } }),
    trash: (documents) => leaves(documents, run({ text: t('documents.library.trashed', { what: about(documents), n: documents.length }, documents.length), call: calls.trashDocuments, params: {}, body: { documents: [...documents] } })),
    restore: (documents) => leaves(documents, run({ text: t('documents.library.restored', { what: about(documents), n: documents.length, folder: one(documents[0])?.path ?? '' }, documents.length), call: calls.restoreDocuments, params: {}, body: { documents: [...documents] } })),
  }
}
