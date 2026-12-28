// What a coding agent is told to set a project up as it stands on the screen: the look, and on top of
// it the heading face, the tokens and the density somebody chose here.
import { instruction, type Look } from '../../looks'
import { brandLooks } from '../../presets'
import type { Density } from '../../samples/sample'

export function handoff(look: Look, { face, css, density }: { face?: string | undefined; css?: string; density: Density }): string {
  return [
    instruction(look, brandLooks.includes(look)),
    ...(face ? [`Our headings have the letters of the look "${face}": copy ui/fonts/${face}.css with the files it names for them to src/ui/fonts/ and import it beside fonts/${look.preset}.css.`] : []),
    ...(css ? [`These tokens are ours. Put them into src/ui/presets/own.css and import it last, after presets/${look.preset}.css:\n\n${css}`] : []),
    ...(density === 'compact' ? ['It is compact: write data-density="compact" on <html>.'] : []),
  ].join('\n\n')
}
