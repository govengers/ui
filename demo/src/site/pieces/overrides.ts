// The props somebody sets on the stage of a piece. The first example of every piece binds them behind
// its own (scripts/pieces/data.ts), so an empty object shows the example as it was written.
import { reactive } from 'vue'

export const overrides = reactive<Record<string, unknown>>({})

export function override(props: Readonly<Record<string, unknown>>): void {
  for (const name of Object.keys(overrides)) if (!(name in props)) delete overrides[name]
  Object.assign(overrides, props)
}
