// Files: every one belongs to a message, so whoever adds one says where.
import { change, state, all, type Inverse } from '../state'
import { filesOfMessage, olderThan, replacedBy, revisionOf } from '../derive/files'
import { answered, mayChange, Refused } from '../server'
import type { FileItem, FileKind, Id, Place } from '../types'
import { newId } from './receive'
import { now } from './triage'
import { sendMessage } from './write'

/** The most one file may have, in megabytes. */
export const largest = 25

const kindOf = (name: string): FileKind => (/\.(webp|png|jpe?g|gif|avif)$/i.test(name) ? 'image' : /^HM-\d|\.(dwg|dxf|svg)$/i.test(name) ? 'drawing' : 'document')

const sizeOf = (bytes: number): number => {
  const tenths = Math.max(1, Math.round(bytes / 1024 / 1024 * 10))
  if (tenths > largest * 10) throw new Refused('tooLarge', { n: largest })
  return tenths
}

/** Takes a file in without posting it: the composer shows it over the text. Refused at once when it is too large. */
export async function uploadFile({ name, bytes }: { name: string; bytes: number }): Promise<Inverse & { id: Id }> {
  const tenths = sizeOf(bytes)
  await answered()
  const id = newId()
  return Object.assign(change((rows) => rows.put('files', { id, workspace: state.workspace, name, kind: kindOf(name), tenths, from: state.me, at: now() })), { id })
}

/** Posts files in one message: one that is there already, or several that were just taken in. */
export function shareFile({ files, place, text = '' }: { files: readonly Id[]; place: Place; text?: string }): Inverse {
  mayChange()
  if (files.some((id) => state.files[id] === undefined)) throw new Refused('gone')
  return sendMessage({ place, text, files, keepsDraft: true })
}

/** "HM-204_floor-plan_rev-E.pdf" after rev D; a name without a revision stays as it is. */
export function nextName(old: FileItem): string {
  const revision = revisionOf(old)
  return revision === undefined ? old.name : old.name.replace(`_rev-${revision}.`, `_rev-${/^\d+$/.test(revision) ? Number(revision) + 1 : String.fromCharCode(revision.charCodeAt(0) + 1)}.`)
}

/** ".pdf": a new version is a file of the same type, or nobody could read it as the one that takes its place. */
export const typeOf = (name: string): string => /\.\w+$/.exec(name)?.[0].toLowerCase() ?? ''

/** A new version of a drawing, posted where it is needed: the old one is marked as replaced wherever it stands. `picked` is the name of the file that was chosen. */
export async function addVersion({ file, place, picked, bytes, text = '' }: { file: Id; place: Place; picked?: string; bytes?: number; text?: string }): Promise<Inverse & { id: Id }> {
  const old = state.files[file]
  if (old === undefined) throw new Refused('gone')
  if (replacedBy(state, file) !== undefined) throw new Refused('replaced')
  if (picked !== undefined && typeOf(picked) !== typeOf(old.name)) throw new Refused('otherType', { type: typeOf(old.name).slice(1).toUpperCase() })
  const tenths = bytes === undefined ? old.tenths : sizeOf(bytes)
  await answered()
  const id = newId()
  const { shows: _, pages: __, ...same } = old
  const back = change((rows) => rows.put('files', { ...same, id, name: nextName(old), from: state.me, at: now(), replaces: old.id, tenths }))
  return Object.assign(all(back, sendMessage({ place, text, files: [id], keepsDraft: true })), { id })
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
    for (const message of Object.values(state.messages)) {
      if (!filesOfMessage(message).includes(file)) continue
      const without = (files: readonly Id[] = []): Id[] => files.filter((id) => id !== file)
      if (message.call !== undefined) {
        rows.patch('messages', message.id, { call: { ...message.call, files: without(message.call.files) } })
        continue
      }
      const files = without(message.files)
      // A message that was nothing but this file goes with it.
      rows.patch('messages', message.id, { files, ...(files.length === 0 && message.text === '' && message.decision === undefined ? { deletedAt: now() } : {}) })
    }
  })
}
