// Which version counts. A newer one changes nothing before it is agreed: until then the last one that was
// signed or approved stays in force, the lease that runs, the instruction that hangs at the door.
import type { DocumentRow, Version } from '../model/types'

/** The current version is the agreed one. */
export const settled = ({ state }: Pick<DocumentRow, 'state'>): boolean => state === 'approved' || state === 'filed'

/** The version that counts while a newer one waits; null in the normal case, when that is the current one, and when none was agreed yet. */
export function stillInForce(document: Pick<DocumentRow, 'id' | 'state' | 'version'>, versions: readonly Pick<Version, 'document' | 'number' | 'agreed'>[]): number | null {
  if (settled(document)) return null
  const agreed = versions.filter((version) => version.document === document.id && version.agreed && version.number < document.version).map(({ number }) => number)
  return agreed.length === 0 ? null : Math.max(...agreed)
}
