// How many lines a change adds and takes away: worked out from both texts, so a count can never disagree with the change it stands beside.
import type { FileChange, ReviewFile } from '../model'

/** The longest common run of lines, in order; what is not in it was added or removed. */
function common(before: readonly string[], after: readonly string[]): number {
  let row = new Array<number>(after.length + 1).fill(0)
  for (const line of before) {
    const next = [0]
    for (let at = 1; at <= after.length; at++) next.push(line === after[at - 1] ? row[at - 1]! + 1 : Math.max(row[at]!, next[at - 1]!))
    row = next
  }
  return row[after.length]!
}

export function changeOf({ name, before, after }: ReviewFile): FileChange {
  const old = before.split('\n')
  const now = after.split('\n')
  const same = common(old, now)
  return { name, added: now.length - same, removed: old.length - same }
}
