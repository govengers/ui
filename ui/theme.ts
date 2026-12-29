// useTheme (D35): what a person chooses about how the application looks, on this device: light, dark
// or the system's theme, how close things stand, how much moves. Each is an attribute on <html> (D37)
// that ui/tokens.css answers to, kept in localStorage, and handed to the application if it wants to
// keep it with the user.
import { computed, effectScope, ref, watch, type ComputedRef, type Ref } from 'vue'
import { useMedia } from './media'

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
    // Nobody has chosen yet: what the project wrote on <html> stands.
    return all.find((value) => value === stored) ?? all.find((value) => value === document.documentElement.getAttribute(`data-${name}`)) ?? all[0]!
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

/**
 * Another theme is there in one frame. On their way from one to the other the words would be black on black: `data-still` on
 * <html> (ui/motion.css) stops every transition, as long as it takes the browser to work out the new colours.
 */
export function atOnce(change: () => void): void {
  const root = document.documentElement
  root.toggleAttribute('data-still', true)
  change()
  void root.offsetWidth
  root.removeAttribute('data-still')
}

const chosen: { [Name in keyof Appearance]: Ref<Appearance[Name]> } = {
  theme: ref(read('theme')), density: ref(read('density')), motion: ref(read('motion')),
}
/** The system's own, heard for as long as the page is open: a system that turns dark in the evening. */
const system = effectScope(true).run(() => useMedia('(prefers-color-scheme: dark)'))!
const dark = computed(() => chosen.theme.value === 'dark' || (chosen.theme.value === 'auto' && system.value))
let applied = false
/** Who keeps the choices with the user: the one that was named last, whoever else had called before. */
let persist: UseThemeOptions['persist']

let saving = false
let owed = false
/** One call after the other, the last of them with what stands then: an answer that takes its time must not bring an old choice back. */
async function save(): Promise<void> {
  owed = true
  if (saving) return
  saving = true
  while (owed) {
    owed = false
    // It holds on this device all the same.
    try { await persist?.({ theme: chosen.theme.value, density: chosen.density.value, motion: chosen.motion.value }) } catch (failure) { reportError(failure) }
  }
  saving = false
}

export interface UseThemeOptions {
  /** Called after a change with all three, one call after the other, what changes meanwhile in one more; so the application can keep them with the user (a livewire call). */
  persist?: (appearance: Appearance) => Promise<void> | void
}

export function useTheme(options: UseThemeOptions = {}): typeof chosen & { dark: ComputedRef<boolean>; set: (value: Theme) => void; cycle: () => void } {
  const { theme, density, motion } = chosen
  if (options.persist) persist = options.persist
  if (!applied) {
    applied = true
    // A detached scope: the watchers must outlive the component that called useTheme first.
    effectScope(true).run(() => {
      for (const name of ['theme', 'density', 'motion'] as const) {
        apply(name, chosen[name].value)
        watch(chosen[name], (value) => {
          if (name === 'theme') atOnce(() => apply(name, value))
          else apply(name, value)
          void save()
        })
      }
      // The system turns dark by itself: at once, before the browser draws it.
      watch(system, () => { if (chosen.theme.value === 'auto') atOnce(() => undefined) }, { flush: 'sync' })
    })
  }
  return {
    theme, density, motion, dark,
    set: value => { theme.value = value },
    cycle: () => { theme.value = theme.value === 'auto' ? 'light' : theme.value === 'light' ? 'dark' : 'auto' },
  }
}
