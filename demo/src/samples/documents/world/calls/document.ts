// One document: its details, its versions, the notes on its pages.
import { anything, count, nonEmpty, nullable, oneOf, optional, stringList, text, type Rule } from '../../../../fake/rules'
import { named, withValues } from '../../model/fields'
import { documentTypes, type ChangedValue, type DocumentRow, type FieldKey, type Version } from '../../model/types'
import { factBefore } from '../../rules/compare'
import { settled, stillInForce } from '../../rules/force'
import { classOf } from '../../rules/retention'
import { changesOf } from '../reads'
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
function addVersion(context: Context, document: DocumentRow, version: Pick<Version, 'size' | 'note' | 'paper' | 'copyOf' | 'file'>): { number: number } {
  if (document.type === 'record') refuse('proof', { document: document.title })
  const number = Math.max(...context.tables.versions.filter((each) => each.document === document.id).map((each) => each.number)) + 1
  // What counted until now is still to be found once the new one waits for an approval.
  if (settled(document)) context.update('versions', `${document.id}/${document.version}`, { agreed: true })
  context.insert('versions', { id: `${document.id}/${number}`, document: document.id, number, by: context.user, at: context.now(), ...version })
  // Approved was the one before: this one is a draft until somebody has agreed to it.
  context.update('documents', document.id, { version: number, ...(document.state === 'approved' ? { state: 'draft' } : {}) })
  const route = openRoute(context, document.id)
  if (route !== undefined) {
    context.update('routes', route.id, { state: 'withdrawn', finishedAt: context.now() })
    context.insert('routes', { ...route, id: context.id(), version: number, at: context.now(), since: context.now(), remindedAt: null, state: 'open', steps: route.steps.map((step) => ({ people: step.people, rule: step.rule, decisions: [] })) })
    context.update('documents', document.id, { state: 'inApproval' })
  }
  return { number }
}

/** The day in its fields is the day it ends. While an older version is still in force it ends on the day of that one, whatever the draft says (approvals.ts). */
const ends = ({ get, tables }: Context, id: string): boolean => stillInForce(get('documents', id), tables.versions) === null
/** What the archive has read counts with the version it is read from: with an older one on top, its rent, its end and its notice. */
function readAgain(context: Context, document: DocumentRow, number: number): void {
  const changes = changesOf(context.tables, document.id, number, document.version)?.list ?? []
  const facts = Object.fromEntries(document.fields.flatMap((field) => { const before = factBefore(field, changes); return before === undefined ? [] : [[field.key, before?.value ?? '']] })) as Partial<Record<FieldKey, string>>
  const { type } = context.get('documents', document.id)
  context.update('documents', document.id, {
    fields: withValues(document.fields, facts),
    ...(facts.amount === undefined ? {} : { amount: facts.amount === '' ? null : Number(facts.amount) }),
    ...(facts.term === undefined || !ends(context, document.id) || classOf(type)?.starts !== 'contractEnd' ? {} : { endsOn: facts.term || null }),
  })
}

/** A share of the page. */
const share: Rule<number> = { problem: (value) => (typeof value === 'number' && value >= 0 && value <= 1 ? undefined : 'must be between 0 and 1') }

export const documentCalls = {
  /** Only what was touched; one entry in the history for each value, with the old one. */
  updateDocument: call({
    body: { title: optional(nonEmpty), type: optional(oneOf(documentTypes)), partner: optional(nullable(nonEmpty)), date: optional(aDay), owner: optional(nonEmpty), tags: optional(stringList), paperCopy: optional(nullable(text)), fields: optional(anything<Partial<Record<FieldKey, string>>>()) },
    run(context, { id }: { id: string }, { fields = {}, tags, ...own }) {
      const before = editable(context, id)
      // What it is, what it is called and its day are what it proves.
      if (own.type === 'record' ? before.type !== 'record' : before.type === 'record' && [own.type, own.title, own.date].some((value) => value !== undefined)) refuse('proof', { document: before.title })
      const kept = classOf(own.type ?? before.type)
      context.update('documents', id, {
        ...own, ...(tags === undefined ? {} : { tags }), fields: withValues(before.fields, { ...named(before.fields, before.partner, own.partner), ...fields }),
        // Two values the archive reckons with stand on the row as well.
        ...(fields.amount === undefined ? {} : { amount: fields.amount === '' ? null : Number(fields.amount) }),
        ...(fields.term === undefined || kept?.starts !== 'contractEnd' || !ends(context, id) ? {} : { endsOn: fields.term === '' ? null : fields.term }),
      } as Partial<DocumentRow>)
      const say = (field: ChangedValue, from: string, to: string): void => { if (from !== to) note(context, id, 'changed', { field, from, to }) }
      for (const [key, value] of Object.entries(own)) say(key as ChangedValue, String(before[key as keyof DocumentRow] ?? ''), String(value ?? ''))
      for (const [key, value] of Object.entries(fields)) say(key as FieldKey, before.fields.find((field) => field.key === key)?.value ?? '', value ?? '')
      if (tags !== undefined && tags.join() !== before.tags.join()) note(context, id, 'tagged', { from: before.tags.join(', '), to: tags.join(', ') })
      return context.shown('documents', id)
    },
  }),
  /** A copy of an older version becomes the newest; nothing is written over. */
  restoreVersion: call({
    body: { number: count },
    run(context, { id }: { id: string }, { number }) {
      const document = editable(context, id)
      const old = context.get('versions', `${id}/${number}`)
      const made = addVersion(context, document, { size: old.size, note: '', copyOf: number, paper: old.paper, ...(old.file ? { file: old.file } : {}) })
      readAgain(context, document, number)
      return made
    },
  }),
  addNote: call({
    body: { version: count, page: count, block: nonEmpty, x: share, y: share, text: nonEmpty },
    run: (context, { id }: { id: string }, body) => context.insert('notes', { id: context.id(), document: context.get('documents', id).id, by: context.user, at: context.now(), resolvedAt: null, ...body, text: body.text.trim() }),
  }),
  resolveNote: call({ run: (context, { id }: { id: string }) => context.update('notes', context.get('notes', id).id, { resolvedAt: context.now(), resolvedBy: context.user })! }),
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
