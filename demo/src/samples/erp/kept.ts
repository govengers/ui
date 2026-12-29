// What belongs to the application and not to a page: a count that was begun, a sentence that was not sent.
// Whoever looks something up meanwhile comes back to it; a new start of the sample begins without it.
import { useSample } from '../sample'

/** `export const useCounts = kept(() => reactive({ ... }))`: the same one on every page. Called in a setup. */
export function kept<Thing extends object>(make: () => Thing): () => Thing {
  const all = new WeakMap<object, Thing>()
  return () => {
    const sample = useSample()
    const known = all.get(sample) ?? make()
    all.set(sample, known)
    return known
  }
}
