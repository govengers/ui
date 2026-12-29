// The appearance as the tests of the site have it: the real one comes through Vite. One for all of them, because a
// module that one test replaced stays replaced for the next file, which would miss the names it did not think of.
// So every name of appearance.ts stands here; vue-tsc says when one is missing.
import { join } from 'node:path'
import { mock } from 'bun:test'
import { ref } from 'vue'
import type * as Appearance from './appearance'

type Names = Record<keyof typeof Appearance, unknown>

export function mockAppearance(own: Partial<Names> = {}): void {
  const worn = { theme: ref('light'), density: ref('comfortable'), motion: ref('system') }
  const names: Names = {
    ...worn, look: ref('neutral'), wanted: ref('neutral'), missed: ref(), missedText: ref(''), chosen: ref(false), changed: ref(false), themeChosen: ref(false),
    looks: [{ preset: 'neutral' }, { preset: 'ledger' }], apps: [], addressKeys: ['look', 'theme', 'density'],
    titleOf: (look: string) => look, appAddress: (id: string, path = '/') => `/app/${id}${path}`,
    choose: () => undefined, resetAt: () => undefined, settingsFor: () => ({}), dressFor: () => undefined,
    dressOf: () => ({ look: 'neutral', theme: 'light', density: 'comfortable' }), ...own,
  }
  mock.module(join(import.meta.dir, '..', 'presets.ts'), () => ({ ...worn, preset: ref('neutral'), brandLooks: [], stored: () => null }))
  mock.module(join(import.meta.dir, 'appearance.ts'), () => names)
  mock.module(join(import.meta.dir, 'screen.ts'), () => ({ phone: ref(false), small: ref(false), narrow: ref(false) }))
}
