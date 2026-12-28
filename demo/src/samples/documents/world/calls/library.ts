// Putting things in order: move, tag, rename, new folders, the trash and the way out of it.
import { nonEmpty, nullable, optional, stringList } from '../../../../fake/rules'
import { below, mayOpen, pathText } from '../../model/folders'
import type { Id } from '../../model/types'
import { whyKept } from '../../rules/retention'
import { nameOf, refuse, refuseKept } from '../refuse'
import { today, type Context } from '../shown'
import { call, ids, note } from './shared'

function openFolder(context: Context, id: Id): string {
  const folder = context.get('folders', id)
  if (!mayOpen(context.tables.folders, id, context.user)) refuse('locked', { folder: folder.name })
  return pathText(context.tables.folders, id)
}
function freeName(context: Context, name: string, parent: Id | null, except?: Id): string {
  const wanted = name.trim()
  if (context.tables.folders.some((folder) => folder.parent === parent && folder.id !== except && folder.name.toLowerCase() === wanted.toLowerCase())) refuse('folderTaken', { name: wanted })
  return wanted
}
const slug = (name: string): string => name.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'folder'

export const libraryCalls = {
  moveDocuments: call({
    body: { documents: ids, folder: nonEmpty },
    run(context, _: Record<never, string>, { documents, folder }) {
      const to = openFolder(context, folder)
      const moved = documents.filter((id) => context.get('documents', id).folder !== folder)
      for (const id of moved) {
        const { folder: from } = context.get('documents', id)
        context.update('documents', id, { folder })
        note(context, id, 'moved', { from: pathText(context.tables.folders, from), to })
      }
      return { moved: moved.length, path: to }
    },
  }),
  /** Adds and takes away; a tag only some of them have can so be given to all. */
  tagDocuments: call({
    body: { documents: ids, add: optional(stringList), remove: optional(stringList) },
    run(context, _: Record<never, string>, { documents, add = [], remove = [] }) {
      for (const id of documents) {
        const { tags } = context.get('documents', id)
        const next = [...tags.filter((tag) => !remove.includes(tag)), ...add.filter((tag) => !tags.includes(tag))]
        if (next.join() === tags.join()) continue
        context.update('documents', id, { tags: next })
        note(context, id, 'tagged', { from: tags.join(', '), to: next.join(', ') })
      }
      return { documents: documents.length }
    },
  }),
  createFolder: call({
    body: { name: nonEmpty, parent: optional(nullable(nonEmpty)) },
    run(context, _: Record<never, string>, { name, parent = null }) {
      if (parent !== null) openFolder(context, parent)
      const wanted = freeName(context, name, parent)
      const base = slug(wanted)
      let id = base
      for (let number = 2; context.tables.folders.some((folder) => folder.id === id); number++) id = `${base}-${number}`
      return context.insert('folders', { id, parent, name: wanted })
    },
  }),
  renameFolder: call({
    body: { name: nonEmpty },
    run(context, { id }: { id: string }, { name }) {
      openFolder(context, id)
      return context.update('folders', id, { name: freeName(context, name, context.get('folders', id).parent, id) })!
    },
  }),
  /** An empty one only: what is filed, or lies in the trash and may come back, keeps its place. */
  deleteFolder: call({
    removes: 'folders',
    run(context, { id }: { id: string }) {
      openFolder(context, id)
      const { name } = context.get('folders', id)
      if (context.tables.folders.some(({ parent }) => parent === id) || context.tables.documents.some(({ folder }) => folder === id)) refuse('folderNotEmpty', { name })
      context.remove('folders', id)
    },
  }),
  /** All of them or none: the first that has to be kept says why. */
  trashDocuments: call({
    body: { documents: ids },
    run(context, _: Record<never, string>, { documents }) {
      for (const id of documents) {
        const document = context.get('documents', id)
        refuseKept(document, whyKept(document, today(context)))
        context.update('documents', id, { trashedAt: context.now() })
        note(context, id, 'trashed')
      }
      return { documents: documents.length }
    },
  }),
  restoreDocuments: call({
    body: { documents: ids },
    run(context, _: Record<never, string>, { documents }) {
      for (const id of documents) {
        context.get('documents', id)
        context.update('documents', id, { trashedAt: null })
        note(context, id, 'restored')
      }
      return { documents: documents.length }
    },
  }),
  /** A folder that is closed: the person who can open it is asked, once. */
  askForAccess: call({
    run(context, { id }: { id: string }) {
      const folder = context.get('folders', id)
      const [person] = folder.restrictedTo ?? []
      const asked = context.tables.notifications.find((each) => each.route === `/library/${id}`)
      if (asked !== undefined) refuse('reminded', { person: nameOf(person ?? ''), at: asked.createdAt })
      context.insert('notifications', { id: context.id(), title: `You asked ${nameOf(person ?? '')} to open the folder ${folder.name}`, by: null, body: null, route: `/library/${id}`, createdAt: context.now(), readAt: null })
      return { person: nameOf(person ?? ''), inside: below(context.tables.folders, id).size }
    },
  }),
}
