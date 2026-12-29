import { expect, test } from 'bun:test'
import { nextTick } from 'vue'
import { useTheme, type Appearance } from './theme'

test('each choice is an attribute on <html>, kept for the next visit; the usual one has none', async () => {
  const root = document.documentElement
  const told: Appearance[] = []
  // A page that asks for the refs before the shell names who keeps them: every change is still told.
  useTheme()
  const { theme, density, motion, cycle } = useTheme({ persist: (appearance) => void told.push(appearance) })
  useTheme()
  density.value = 'compact'
  motion.value = 'reduced'
  theme.value = 'auto'
  cycle()
  await nextTick()
  expect([root.dataset['theme'], root.dataset['density'], root.dataset['motion']]).toEqual(['light', 'compact', 'reduced'])
  expect(['theme', 'density', 'motion'].map((name) => localStorage.getItem(`ui.${name}`))).toEqual(['light', 'compact', 'reduced'])
  expect(told.at(-1)).toEqual({ theme: 'light', density: 'compact', motion: 'reduced' })
  theme.value = 'auto'
  density.value = 'comfortable'
  motion.value = 'system'
  await nextTick()
  expect([root.dataset['theme'], root.dataset['density'], root.dataset['motion']]).toEqual([undefined, undefined, undefined])
})

test('a call that takes its time does not bring an old choice back: the next one goes after it, with what stands then', async () => {
  const calls: { theme: string; answer: () => void }[] = []
  const { theme } = useTheme({ persist: ({ theme }) => new Promise<void>((resolve) => { calls.push({ theme, answer: resolve }) }) })
  for (const value of ['dark', 'light', 'dark', 'auto'] as const) {
    theme.value = value
    await nextTick()
  }
  expect(calls.map((call) => call.theme)).toEqual(['dark'])
  calls[0]!.answer()
  await new Promise((resolve) => setTimeout(resolve))
  expect(calls.map((call) => call.theme)).toEqual(['dark', 'auto'])
  calls[1]!.answer()
  await new Promise((resolve) => setTimeout(resolve))
  expect(calls).toHaveLength(2)
  useTheme({ persist: () => undefined })
})

test('whether it is dark follows the choice, and the system as long as nobody has chosen', async () => {
  const { matchMedia } = globalThis
  let turn = (): void => undefined
  const media = { matches: false, addEventListener: (_: string, listener: () => void) => { turn = listener }, removeEventListener: () => undefined }
  globalThis.matchMedia = (() => media) as never
  // The module as a page loads it, with this system under it.
  const { useTheme: fresh } = await import(`${'./theme'}?system`) as { useTheme: typeof useTheme }
  globalThis.matchMedia = matchMedia
  const { theme, dark } = fresh()
  expect(dark.value).toBe(false)
  media.matches = true
  turn()
  expect(dark.value).toBe(true)
  theme.value = 'light'
  expect(dark.value).toBe(false)
  media.matches = false
  turn()
  theme.value = 'dark'
  expect(dark.value).toBe(true)
  theme.value = 'auto'
  await nextTick()
  expect(dark.value).toBe(false)
})

test('another theme is there at once: no colour has a way while it is worked out, another density has', async () => {
  const seen: [string, boolean][] = []
  const watcher = new MutationObserver((changes) => { for (const { attributeName, oldValue } of changes) seen.push([attributeName!, oldValue !== null]) })
  watcher.observe(document.documentElement, { attributes: true, attributeOldValue: true })
  const { theme, density } = useTheme()
  theme.value = 'dark'
  await nextTick()
  density.value = 'compact'
  await nextTick()
  theme.value = 'auto'
  density.value = 'comfortable'
  await nextTick()
  watcher.disconnect()
  // On before the theme, off after it.
  expect(seen.slice(0, 4)).toEqual([['data-still', false], ['data-theme', false], ['data-still', true], ['data-density', false]])
  expect(document.documentElement.hasAttribute('data-still')).toBe(false)
})

test('what the project wrote on <html> stands until somebody chooses', async () => {
  localStorage.clear()
  document.documentElement.dataset['density'] = 'compact'
  document.documentElement.dataset['theme'] = 'sepia'
  // A page that loads anew: the module reads once, at the start.
  const fresh = await import(`./theme?${Date.now()}`) as { useTheme: typeof useTheme }
  const { density, theme } = fresh.useTheme()
  expect([density.value, theme.value]).toEqual(['compact', 'auto'])
  expect(document.documentElement.dataset['density']).toBe('compact')
  expect(document.documentElement.dataset['theme']).toBeUndefined()
  density.value = 'comfortable'
  await nextTick()
  expect(document.documentElement.dataset['density']).toBeUndefined()
})
