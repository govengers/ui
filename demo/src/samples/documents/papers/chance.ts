// Numbers that look measured and are the same every time: made from a name, not drawn in order, so a
// page says the same whichever page was opened before it.

/** A whole number between two bounds, both included. */
export function between(name: string, least: number, most: number): number {
  let hash = 2166136261
  for (let index = 0; index < name.length; index++) hash = Math.imul(hash ^ name.charCodeAt(index), 16777619)
  hash = Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d)
  hash = Math.imul(hash ^ (hash >>> 12), 0x297a2d39)
  return least + ((hash ^ (hash >>> 15)) >>> 0) % (most - least + 1)
}
export const pick = <Item>(name: string, items: readonly Item[]): Item => items[between(name, 0, items.length - 1)]!
