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
