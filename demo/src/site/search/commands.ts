// What the search offers before a word is typed: the places of the site, the applications, how it looks.
import type { PaletteCommand } from '../../../../ui/blocks/CommandPalette/palette'
import { appAddress, apps, choose, density, looks, theme, titleOf, wanted } from '../appearance'
import { aboutOf } from '../apps/about'
import { areas, foundations } from '../frame/areas'

const themes = { auto: 'System', light: 'Light', dark: 'Dark' } as const
const densities = { comfortable: 'Comfortable', compact: 'Compact' } as const
const keysOf = <Name extends string>(names: Record<Name, string>): Name[] => Object.keys(names) as Name[]

export const commandsOf = (reach: (to: string) => boolean): PaletteCommand[] => [
  ...[...areas, foundations].filter(({ to }) => reach(to)).map(({ to, label }): PaletteCommand => ({ id: to, label, group: 'Go to', to })),
  ...apps.map((app): PaletteCommand => ({
    id: `app:${app.id}`, label: aboutOf(app.id).kind, group: 'Applications', hint: `${app.name}. ${app.job}`, words: [app.name, app.id], run: () => location.assign(appAddress(app.id)),
  })),
  {
    id: 'look', label: 'Look', group: 'Appearance', detail: titleOf(wanted.value), words: ['preset', 'skin', 'brand'],
    items: looks.map(({ preset }) => ({ id: preset, label: titleOf(preset), checked: preset === wanted.value, run: () => choose({ look: preset }) })),
  },
  {
    id: 'theme', label: 'Theme', group: 'Appearance', detail: themes[theme.value], words: ['dark mode', 'colour scheme'],
    items: keysOf(themes).map((name) => ({ id: name, label: themes[name], checked: name === theme.value, run: () => choose({ theme: name }) })),
  },
  {
    id: 'density', label: 'Density', group: 'Appearance', detail: densities[density.value], words: ['compact', 'spacing'],
    items: keysOf(densities).map((name) => ({ id: name, label: densities[name], checked: name === density.value, run: () => choose({ density: name }) })),
  },
]
