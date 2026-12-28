// The appearance as the tests of the site have it: the real one comes through Vite. One for all of them, because a
// module that one test replaced stays replaced for the next file, which would miss the names it did not think of.
import { join } from 'node:path'
import { mock } from 'bun:test'
import { ref } from 'vue'

export function mockAppearance(own: Record<string, unknown> = {}): void {
  const worn = { theme: ref('light'), density: ref('comfortable'), motion: ref('system') }
  mock.module(join(import.meta.dir, '..', 'presets.ts'), () => ({ ...worn, preset: ref('neutral') }))
  mock.module(join(import.meta.dir, 'appearance.ts'), () => ({
    ...worn, look: ref('neutral'), looks: [{ preset: 'neutral' }, { preset: 'ledger' }], titleOf: (look: string) => look,
    appAddress: (id: string) => `/app/${id}/`, dressOf: () => ({ look: 'neutral', theme: 'light', density: 'comfortable' }), ...own,
  }))
}
