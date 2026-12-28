// Files: every one belongs to a message, so whoever adds one says where.
import { change, state, all, type Inverse } from '../state'
import { olderThan, revisionOf } from '../derive/files'
import { answered, mayChange, Refused } from '../server'
import type { FileItem, FileKind, Id, Place } from '../types'
import { newId } from './receive'
import { now } from './triage'
import { sendMessage } from './write'

/** The most one file may have, in megabytes. */
export const largest = 25

const kindOf = (name: string): FileKind => (/\.(webp|png|jpe?g|gif|avif)$/i.test(name) ? 'image' : /^HM-\d|\.(dwg|dxf|svg)$/i.test(name) ? 'drawing' : 'document')

/** Takes a file in without posting it: the composer shows it over the text. Refused at once when it is too large. */
export async function uploadFile({ name, bytes }: { name: string; bytes: number }): Promise<Inverse & { id: Id }> {
  const tenths = Math.max(1, Math.round(bytes / 1024 / 1024 * 10))
  if (tenths > largest * 10) throw new Refused('tooLarge', { n: largest })
  await answered()
  const id = newId()
  return Object.assign(change((rows) => rows.put('files', { id, workspace: state.workspace, name, kind: kindOf(name), tenths, from: state.me, at: now() })), { id })
}

export function shareFile({ file, place, text = '' }: { file: Id; place: Place; text?: string }): Inverse {
  mayChange()
  if (state.files[file] === undefined) throw new Refused('gone')
  return sendMessage({ place, text, files: [file] })
}

/** A new version of a drawing, posted where the old one stood last: that one is marked as replaced everywhere. */
export function addVersion({ file, place, pages, tenths }: { file: Id; place: Place; pages?: number; tenths?: number }): Inverse & { id: Id } {
  mayChange()
  const old = state.files[file]
  if (old === undefined) throw new Refused('gone')
  const revision = revisionOf(old)
  if (Object.values(state.files).some((each) => each.replaces === file)) throw new Refused('replaced')
  const next = revision === undefined ? undefined : String.fromCharCode(revision.charCodeAt(0) + 1)
  const id = newId()
  const item: FileItem = { ...old, id, name: next === undefined ? old.name : old.name.replace(`_rev-${revision}.`, `_rev-${next}.`), from: state.me, at: now(), replaces: old.id, ...(pages === undefined ? {} : { pages }), ...(tenths === undefined ? {} : { tenths }) }
  const back = change((rows) => rows.put('files', item))
  return Object.assign(all(back, sendMessage({ place, text: '', files: [id] })), { id })
}

/** Takes a file away, from every message that carries it. */
export function removeFile({ file }: { file: Id }): Inverse {
  mayChange()
  const item = state.files[file]
  if (item === undefined) throw new Refused('gone')
  if (item.from !== state.me) throw new Refused('notYours')
  const newer = Object.values(state.files).find((each) => each.replaces === file)
  const [older] = olderThan(state, item)
  return change((rows) => {
    rows.drop('files', file)
    // The chain of versions closes over the gap.
    if (newer !== undefined) rows.patch('files', newer.id, { replaces: older?.id })
    for (const message of Object.values(state.messages)) if (message.files?.includes(file)) rows.patch('messages', message.id, { files: message.files.filter((id) => id !== file) })
  })
}
