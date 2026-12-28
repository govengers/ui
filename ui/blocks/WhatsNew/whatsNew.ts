// WhatsNew's default memory: the minor line the user saw last, in localStorage (once per browser).
// A project that wants once per user passes readSeen and writeSeen backed by a user setting. A
// storage that is missing or blocked reads as nothing stored: decideWhatsNew treats that as a
// first visit, so the notes never open on every load.
import { compareVersions, mergedGroups, plainVersion, versionLine, type ReleaseLine } from '../../changelog'

type Memory = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export const defaultStorageKey = 'ui.whatsNew'

function local(): Memory | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage
  } catch {
    return undefined
  }
}

/** The stored line (or a full version stored by an older copy), or undefined. */
export function readSeen(storageKey = defaultStorageKey, storage = local()): string | undefined {
  try {
    return storage?.getItem(storageKey) ?? undefined
  } catch {
    return undefined
  }
}

/** Never an older one than stands there: a tab that is still open from before the update may be closed last. */
export function writeSeen(line: string, storageKey = defaultStorageKey, storage = local()): void {
  const known = versionLine(readSeen(storageKey, storage))
  if (known !== undefined && compareVersions(known, line) > 0) return
  try {
    storage?.setItem(storageKey, line)
  } catch {
    // a full or blocked storage: the next load counts as a first visit and stays silent
  }
}

/** Forgets the stored line: the next mount is a first visit again (silent). */
export function resetWhatsNew(storageKey = defaultStorageKey, storage = local()): void {
  try {
    storage?.removeItem(storageKey)
  } catch {
    // nothing stored, nothing to forget
  }
}

/** What the running build has of the changelog: a file may know a patch that is not out yet, or was taken back. */
export function linesOf(lines: readonly ReleaseLine[], running: string): ReleaseLine[] {
  const build = plainVersion(running)
  if (build === undefined) return [...lines]
  return lines.map((line) => ({ ...line, releases: line.releases.filter(({ version }) => compareVersions(version, build) <= 0) })).filter(({ releases }) => releases.length > 0)
}

/** What came since the last visit: the running line and every one before it that says anything, newest first. */
export function linesSince(lines: readonly ReleaseLine[], running: string, seen: string): ReleaseLine[] {
  return lines.filter((line) => compareVersions(line.line, running) <= 0 && compareVersions(line.line, seen) > 0 && mergedGroups(line).length > 0)
}

/** It has something new in it, not only what was put right. */
export const hasFeatures = (line: ReleaseLine): boolean => mergedGroups(line).some(({ group }) => group === 'Features')

/** The day its `x.y.0` came, for `formatDate`: noon, or west of UTC it would be the day before. */
export const dayOfLine = (line: ReleaseLine): string | undefined => {
  const date = line.releases.at(-1)?.date
  return date === undefined ? undefined : `${date}T12:00:00`
}
