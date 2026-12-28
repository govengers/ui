// One document: its details, its versions, the notes on its pages.
import { amount, anything, count, nonEmpty, nullable, optional, stringList, text } from '../../../../fake/rules'
import { withValues } from '../../model/fields'
import type { DocumentRow, FieldKey } from '../../model/types'
import { refuse } from '../refuse'
import type { Context } from '../shown'
import { aDay, call, note, openRoute, upload } from './shared'
import { acceptedTypes, largestFile } from './post'

/** What is being decided stays as it is until it is decided. */
function editable(context: Context, id: string | undefined): DocumentRow {
  const document = context.get('documents', id)
  if (openRoute(context, document.id)?.state === 'open') refuse('underApproval', { document: document.title })
  return document
}
/** A new version on top; a running approval begins again with it. */
function addVersion(context: Context, document: DocumentRow, version: { size: number; note: string; paper: string | null; file?: { name: string; type: string; url: string } }): { number: number } {
  const number = Math.max(...context.tables.versions.filter((each) => each.document === document.id).map((each) => each.number)) + 1
  context.insert('versions', { id: `${document.id}/${number}`, document: document.id, number, by: context.user, at: context.now(), ...version })
  context.update('documents', document.id, { version: number })
  const route = openRoute(context, document.id)
  if (route !== undefined) {
    context.update('routes', route.id, { state: 'withdrawn', finishedAt: context.now() })
    context.insert('routes', { ...route, id: context.id(), version: number, at: context.now(), since: context.now(), remindedAt: null, state: 'open', steps: route.steps.map((step) => ({ people: step.people, rule: step.rule, decisions: [] })) })
    context.update('documents', document.id, { state: 'inApproval' })
  }
  return { number }
}

export const documentCalls = {
  /** Only what the form touched; one entry in the history for each field, with the old value. */
  updateDocument: call({
    body: { title: optional(nonEmpty), partner: optional(nullable(nonEmpty)), date: optional(aDay), amount: optional(nullable(amount)), owner: optional(nonEmpty), tags: optional(stringList), paperCopy: optional(nullable(text)), endsOn: optional(nullable(aDay)), fields: optional(anything<Partial<Record<FieldKey, string>>>()) },
    run(context, { id }: { id: string }, { fields, ...patch }) {
      const before = editable(context, id)
      const next: Partial<DocumentRow> = { ...patch, ...(fields === undefined ? {} : { fields: withValues(before.fields, fields) }) } as Partial<DocumentRow>
      context.update('documents', id, next)
      for (const [key, value] of Object.entries(patch)) if (JSON.stringify(before[key as keyof DocumentRow]) !== JSON.stringify(value)) note(context, id, 'changed', { from: `${key}: ${String(before[key as keyof DocumentRow] ?? '')}`, to: String(value ?? '') })
      for (const [key, value] of Object.entries(fields ?? {})) {
        const old = before.fields.find((field) => field.key === key)?.value ?? ''
        if (old !== value) note(context, id, 'changed', { from: `${key}: ${old}`, to: value ?? '' })
      }
      return context.shown('documents', id)
    },
  }),
  /** A copy of an older version becomes the newest; nothing is written over. */
  restoreVersion: call({
    body: { number: count },
    run(context, { id }: { id: string }, { number }) {
      const document = editable(context, id)
      const old = context.get('versions', `${id}/${number}`)
      const added = addVersion(context, document, { size: old.size, note: `Copy of version ${number}`, paper: old.paper, ...(old.file ? { file: old.file } : {}) })
      note(context, id, 'versionRestored', { from: String(number), to: String(added.number) })
      return added
    },
  }),
  addNote: call({
    body: { version: count, page: count, block: nonEmpty, text: nonEmpty },
    run: (context, { id }: { id: string }, body) => context.insert('notes', { id: context.id(), document: context.get('documents', id).id, by: context.user, at: context.now(), resolvedAt: null, ...body }),
  }),
  resolveNote: call({ run: (context, { id }: { id: string }) => context.update('notes', context.get('notes', id).id, { resolvedAt: context.now() })! }),
}
export const documentUploads = {
  uploadVersion: upload({
    contentTypes: acceptedTypes, maximum: largestFile,
    run(context, { id, note: about }: { id: string; note?: string; name?: string }, file) {
      const { url, name, type, size } = file
      return { document: id, ...addVersion(context, context.get('documents', id), { size, note: about ?? '', paper: null, file: { name, type, url } }) }
    },
  }),
}
