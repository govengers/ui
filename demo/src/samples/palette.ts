// What every sample hands its CommandPalette: the areas with their shortcuts, and what the account menu
// can do, so that nobody has to know where the switch for the colours is.
import type { MenuItem } from '../../../ui/Menu/menu'
import type { PaletteCommand, PalettePlace } from '../../../ui/blocks/CommandPalette/palette'
import type { Keys } from '../../../ui/shortcuts'
import type { SampleNavItem } from './sample'

export const placesIn = (nav: readonly SampleNavItem[], keys: Readonly<Record<string, Keys | undefined>> = {}): PalettePlace[] =>
  nav.map(({ name, label, icon, to }) => ({ id: name, label, icon, to: to ?? { name }, keys: keys[name] }))

/** What the menu can do, up to its first line: what ends the visit or starts it over stays in the menu. */
export function commandsIn(menu: readonly MenuItem[]): PaletteCommand[] {
  const line = menu.findIndex(({ label }) => label === '-')
  return (line < 0 ? menu : menu.slice(0, line)).filter(({ disabled }) => !disabled).map(({ label, icon, to, run }) => ({ id: label, label, icon, to, run }))
}
