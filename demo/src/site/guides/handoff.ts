// What a coding agent is told to set a project up as it stands on the screen: the look, and on top of
// it the heading face, the tokens and the density somebody chose here.
import { instruction, type Look } from '../../looks'
import { brandLooks } from '../../presets'
import type { Density } from '../../samples/sample'

export interface Faint { /** Contrast checks that fail with these tokens. */ count: number; /** The nearest colour with which none does. */ better?: string | undefined }

export function handoff(look: Look, { face, css, density, faint }: { face?: string | undefined; css?: string; density: Density; faint?: Faint | undefined }): string {
  return [
    instruction(look, brandLooks.includes(look)),
    ...(face ? [`Our headings have the letters of the look "${face}": copy ui/fonts/${face}.css with the files it names for them to src/ui/fonts/ and import it beside fonts/${look.preset}.css.`] : []),
    ...(css ? [`These tokens are ours. Put them into src/ui/presets/own.css and import it last, after presets/${look.preset}.css:\n\n${css}`] : []),
    ...(css && faint ? [`With them ${faint.count} contrast ${faint.count === 1 ? 'check fails' : 'checks fail'}, so some text will be hard to read.${faint.better ? ` ${faint.better} is the nearest colour with which all of them pass: ask us before you build with the other one.` : ''} \`just contrast\` measures it in the project.`] : []),
    ...(density === 'compact' ? ['It is compact: write data-density="compact" on <html> in index.html. It holds until somebody chooses otherwise.'] : []),
  ].join('\n\n')
}
