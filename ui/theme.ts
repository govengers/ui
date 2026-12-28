// useTheme (D35): what a person chooses about how the application looks, on this device: light, dark
// or the system's theme, how close things stand, how much moves. Each is an attribute on <html> (D37)
// that ui/tokens.css answers to, kept in localStorage, and handed to the application if it wants to
// keep it with the user.
import { effectScope, ref, watch, type Ref } from 'vue'

export type Theme = 'auto' | 'light' | 'dark'
export type Density = 'comfortable' | 'compact'
/** `system` asks the system whether to reduce motion; the other two overrule it. */
export type Motion = 'system' | 'reduced' | 'full'
export interface Appearance { theme: Theme; density: Density; motion: Motion }

/** The first value of each is the usual one: it has no attribute. */
const values: { [Name in keyof Appearance]: readonly Appearance[Name][] } = {
  theme: ['auto', 'light', 'dark'],
  density: ['comfortable', 'compact'],
  motion: ['system', 'reduced', 'full'],
}

function read<Name extends keyof Appearance>(name: Name): Appearance[Name] {
  const all = values[name]
  try {
    const stored = localStorage.getItem(`ui.${name}`)
    return all.find((value) => value === stored) ?? all[0]!
  } catch {
    return all[0]!
  }
}

function apply(name: keyof Appearance, value: string): void {
  const root = document.documentElement
  if (value === values[name][0]) root.removeAttribute(`data-${name}`)
  else root.setAttribute(`data-${name}`, value)
  try { localStorage.setItem(`ui.${name}`, value) } catch { /* private mode: the attribute still applies */ }
}

const chosen: { [Name in keyof Appearance]: Ref<Appearance[Name]> } = {
  theme: ref(read('theme')), density: ref(read('density')), motion: ref(read('motion')),
}
let applied = false
/** Who keeps the choices with the user: the one that was named last, whoever else had called before. */
let persist: UseThemeOptions['persist']

export interface UseThemeOptions {
  /** Called after every change with all three, so the application can keep them with the user (a livewire call). */
  persist?: (appearance: Appearance) => Promise<void> | void
}

export function useTheme(options: UseThemeOptions = {}): typeof chosen & { set: (value: Theme) => void; cycle: () => void } {
  const { theme, density, motion } = chosen
  if (options.persist) persist = options.persist
  if (!applied) {
    applied = true
    // A detached scope: the watchers must outlive the component that called useTheme first.
    effectScope(true).run(() => {
      for (const name of ['theme', 'density', 'motion'] as const) {
        apply(name, chosen[name].value)
        watch(chosen[name], (value) => {
          apply(name, value)
          void persist?.({ theme: theme.value, density: density.value, motion: motion.value })
        })
      }
    })
  }
  return {
    theme, density, motion,
    set: value => { theme.value = value },
    cycle: () => { theme.value = theme.value === 'auto' ? 'light' : theme.value === 'light' ? 'dark' : 'auto' },
  }
}
