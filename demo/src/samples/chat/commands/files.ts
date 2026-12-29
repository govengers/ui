// Files: every one belongs to a message, so whoever adds one says where.
import { change, state, all, type Inverse } from '../state'
import { filesOfMessage, replacedBy, revisionOf } from '../derive/files'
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

/** "HM-204_floor-plan_rev-E.pdf" after rev D, or the revision the picked file says it is; a name without a revision stays as it is. */
export function nextName(old: FileItem, picked?: string): string {
  const revision = revisionOf(old)
  if (revision === undefined) return old.name
  const next = (picked === undefined ? undefined : revisionOf({ name: picked })?.toUpperCase()) ?? (/^\d+$/.test(revision) ? Number(revision) + 1 : String.fromCharCode(revision.charCodeAt(0) + 1))
  return old.name.replace(`_rev-${revision}.`, `_rev-${next}.`)
}
/** 4 for rev D and for rev 4: what comes after what. */
const orderOf = (revision: string): number => (/^\d+$/.test(revision) ? Number(revision) : revision.toUpperCase().charCodeAt(0) - 64)
/** The revision the picked file says it is, when that one is not after the one it would take the place of: somebody took the old plan again. */
export function outdated(old: FileItem, picked: string): string | undefined {
  const [before, now] = [revisionOf(old), revisionOf({ name: picked })]
  return before !== undefined && now !== undefined && orderOf(now) <= orderOf(before) ? now.toUpperCase() : undefined
}

/** "HM-204": the drawing a name belongs to. */
const drawingOf = (name: string): string | undefined => /^([a-z]+-\d+)(?=[_ .-])/i.exec(name)?.[1]?.toUpperCase()
/** ".pdf": a new version is a file of the same type, or nobody could read it as the one that takes its place. */
export const typeOf = (name: string): string => /\.\w+$/.exec(name)?.[0].toLowerCase() ?? ''

/** A new version of a drawing, posted where it is needed: the old one is marked as replaced wherever it stands. `picked` is the name of the file that was chosen. */
export async function addVersion({ file, place, picked, bytes, text = '' }: { file: Id; place: Place; picked?: string; bytes?: number; text?: string }): Promise<Inverse & { id: Id }> {
  const old = state.files[file]
  if (old === undefined) throw new Refused('gone')
  if (replacedBy(state, file) !== undefined) throw new Refused('replaced')
  if (picked !== undefined && typeOf(picked) !== typeOf(old.name)) throw new Refused('otherType', { type: typeOf(old.name).slice(1).toUpperCase() })
  const [mine, theirs] = [drawingOf(old.name), picked === undefined ? undefined : drawingOf(picked)]
  if (mine !== undefined && theirs !== undefined && mine !== theirs) throw new Refused('otherDrawing', { picked: theirs, drawing: mine })
  const wrong = picked === undefined ? undefined : outdated(old, picked)
  if (wrong !== undefined) throw new Refused('outdated', { picked: wrong, revision: revisionOf(old)! })
  const tenths = bytes === undefined ? old.tenths : sizeOf(bytes)
  await answered()
  const id = newId()
  const { shows: _, pages: __, ...same } = old
  // File and message go to the server together: no plan is replaced by one that nobody got.
  const back = change((rows) => rows.put('files', { ...same, id, name: nextName(old, picked), from: state.me, at: now(), replaces: old.id, tenths }))
  return Object.assign(all(back, sendMessage({ place, text, files: [id], keepsDraft: true, arrived: true })), { id })
}

/** Takes a file away, from every message that carries it. */
export function removeFile({ file }: { file: Id }): Inverse {
  mayChange()
  const item = state.files[file]
  if (item === undefined) throw new Refused('gone')
  if (item.from !== state.me) throw new Refused('notYours')
  const newer = Object.values(state.files).filter((each) => each.replaces === file)
  return change((rows) => {
    rows.drop('files', file)
    // The chain of versions closes over the gap.
    for (const { id } of newer) rows.patch('files', id, { replaces: item.replaces })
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
