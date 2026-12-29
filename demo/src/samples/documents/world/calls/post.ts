// The post: a file comes in and is read, somebody says what it is and where it belongs.
import { anything, nonEmpty, nullable, optional, stringList } from '../../../../fake/rules'
import { documentTypes, type DocumentRow, type DocumentType, type FieldKey, type Id, type SavedSearch } from '../../model/types'
import { plusDays } from '../../model/time'
import { asType, named, withValues } from '../../model/fields'
import { mayOpen, pathText } from '../../model/folders'
import { recognise, usualFolder } from '../../rules/recognise'
import { stepsOfInvoice } from '../../rules/approval'
import { tell } from '../news'
import { findsOf } from '../reads'
import { refuse } from '../refuse'
import { customersOf, today, type Context } from '../shown'
import { aDay, call, newDocument, upload } from './shared'

const documentType = { problem: (value: unknown) => ((documentTypes as readonly unknown[]).includes(value) ? undefined : 'must be one of the document types') } as { problem(value: unknown): string | undefined; readonly type?: DocumentType }
/** Reading a file takes a moment. */
const readingTime = 1500

/** Whoever saved a search hears of a document that has become one of its finds. */
function tellSearches(context: Context, id: Id, change: () => void): void {
  const finding = (): SavedSearch[] => context.tables.searches.filter((search) => search.notify && findsOf(context, search).some(({ document }) => document.id === id))
  const before = finding()
  change()
  for (const search of finding().filter((each) => !before.includes(each))) tell(context, { by: null, what: 'found', about: { search: search.name, title: context.get('documents', id).title }, route: `/search?saved=${search.id}` })
}

export const postCalls = {
  /** Files a document from the desk with what the form says; an invoice begins its route. */
  fileDocument: call({
    body: { title: optional(nonEmpty), type: documentType, folder: nonEmpty, partner: optional(nullable(nonEmpty)), date: aDay, amount: optional(nullable(anything<number>())), fields: optional(anything<Partial<Record<FieldKey, string>>>()), tags: optional(stringList) },
    run(context, { id }: { id: string }, { title, type, folder, partner, date, amount, fields = {}, tags }) {
      const document = context.get('documents', id)
      if (document.folder !== null) refuse('alreadyFiled', { document: document.title, folder: pathText(context.tables.folders, document.folder) })
      if (document.trashedAt !== null) refuse('inTrash', { document: document.title })
      const place = context.get('folders', folder)
      if (!mayOpen(context.tables.folders, folder, context.user)) refuse('locked', { folder: place.name })
      const asked = type === 'invoice'
      const values = withValues(asType(document.fields, document.type, type), { ...named(document.fields, document.partner, partner), ...fields, ...(amount === undefined ? {} : { amount: amount === null ? '' : String(amount) }) })
      const patch: Partial<DocumentRow> = {
        type, folder, date, fields: values, state: asked ? 'inApproval' : 'filed', suggestedFolder: null,
        ...(title === undefined ? {} : { title }), ...(partner === undefined ? {} : { partner }), ...(amount === undefined ? {} : { amount }), ...(tags === undefined ? {} : { tags }),
        ...(fields.term !== undefined && (type === 'contract' || type === 'lease' || type === 'insurance') ? { endsOn: fields.term || null } : {}),
      }
      tellSearches(context, id, () => context.update('documents', id, patch))
      context.insert('activity', { id: context.id(), document: id, by: context.user, at: context.now(), what: 'filed', to: pathText(context.tables.folders, folder) })
      if (asked) context.insert('routes', { id: context.id(), document: id, version: document.version, askedBy: context.user, at: context.now(), due: plusDays(today(context), 10), message: '', steps: stepsOfInvoice(amount ?? 0), state: 'open', since: context.now(), finishedAt: null, remindedAt: null })
      return { document: id, folder, path: pathText(context.tables.folders, folder) }
    },
  }),
}

export const acceptedTypes = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'image/tiff', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'] as const
export const largestFile = 25 * 1024 * 1024

export const postUploads = {
  /** Without a folder onto the desk, where it is read; with one straight into it, as a draft. */
  uploadDocument: upload({
    contentTypes: acceptedTypes, maximum: largestFile,
    run(context, { folder }: { name?: string; folder?: string }, file) {
      const known = recognise(file.name)
      if (folder !== undefined && !mayOpen(context.tables.folders, folder, context.user)) refuse('locked', { folder: context.get('folders', folder).name })
      const row = newDocument(context, { title: known.title, source: 'upload', state: folder === undefined ? 'reading' : 'draft', folder: folder ?? null, ...(folder === undefined ? {} : { type: known.type, partner: known.partner, date: known.date ?? today(context) }) }, { size: file.size, file: { name: file.name, type: file.type, url: file.url } })
      if (folder === undefined) context.after(readingTime, () => {
        tellSearches(context, row.id, () => context.update('documents', row.id, { state: 'incoming', type: known.type, partner: known.partner, date: known.date, suggestedFolder: usualFolder(known.type, known.partner, known.date, customersOf(context.tables)) }))
      })
      return { id: row.id, title: row.title, folder: row.folder }
    },
  }),
}
