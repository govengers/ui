// What somebody has begun to fill in and not sent yet. It waits while they look at the next document or
// follow a link, for as long as the application is open; starting over begins with nothing.
import { useSample } from '../../sample'

const begun = new WeakMap<object, Map<string, unknown>>()

/** The one of this name, or what `make` begins with. */
export function beginOrGoOn<T>(name: string, make: () => T): T {
  const { engine } = useSample()
  const all = begun.get(engine) ?? new Map<string, unknown>()
  begun.set(engine, all)
  if (!all.has(name)) all.set(name, make())
  return all.get(name) as T
}
