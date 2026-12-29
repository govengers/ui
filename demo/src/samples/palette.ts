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
  return asCommands(line < 0 ? menu : menu.slice(0, line))
}
/** What opens a menu beside it goes one level down in the palette, too. */
const asCommands = (menu: readonly MenuItem[]): PaletteCommand[] =>
  menu.filter(({ disabled }) => !disabled).map(({ label, icon, detail, checked, to, run, action, items }) => ({
    // What the menu names as a call changes something: who types "busy" to find a colleague does not become it with Enter.
    id: label, label, icon, checked, to, run, action, mutating: action !== undefined, ...(items && { detail: detail === undefined ? undefined : String(detail), items: asCommands(items.flatMap((entry) => ('label' in entry ? [entry] : entry.items))) }),
  }))
