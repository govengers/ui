// What the application has found in a document, as marks on its pages: where a value was read, what a
// version changed, the lines a check is about. A quiet one shows only while somebody points at it.
import type { PageMark } from '../../../../../ui/blocks/PageViewer/pages'
import type { Changes, DeskItem, ShownDocument } from '../world'

interface Found {
  fields: ShownDocument['fields']
  changes?: Changes | null | undefined
  checks?: DeskItem['checks'] | undefined
}
/** `quiet`: nobody has to decide, so what changed and what was checked waits for the pointer. A value that was hard to read never does. */
export function marksOf({ fields, changes, checks = [] }: Found, t: (key: string) => string, quiet: { changes: boolean; checks: boolean } = { changes: false, checks: false }): PageMark[] {
  const marks = new Map<string, PageMark>()
  // The place of a letterhead belongs to the form that files it.
  for (const id of ['title', 'date', 'from']) marks.set(id, { id, label: '', quiet: true })
  for (const { key, anchor, unsure } of fields) if (anchor !== null) marks.set(anchor, { id: anchor, label: t(`documents.words.field.${key}`), quiet: unsure === undefined })
  for (const { block, heading, kind } of changes?.list ?? []) if (kind !== 'removed') marks.set(block, { id: block, label: heading, quiet: quiet.changes })
  for (const { block, text } of checks.flatMap(({ ok, lines = [] }) => (ok ? [] : lines))) marks.set(block, { id: block, label: text, quiet: quiet.checks })
  return [...marks.values()]
}
