// The stylesheets of the looks as text, for whatever reads their values: grounds, ratios, the block to copy.
import { readTokens, resolve, type Rgb, type Scheme } from '../../../../scripts/contrast-core'
import tokensCss from '../../../../ui/tokens.css?raw'

const shipped = import.meta.glob<string>('../../../../ui/presets/*.css', { query: '?raw', import: 'default', eager: true })
const derived = import.meta.glob<string>('../../../../brands/*/preset.css', { query: '?raw', import: 'default', eager: true })

export const defaults = tokensCss
/** The preset as it is copied. */
export function presetCss(look: string): string {
  return shipped[`../../../../ui/presets/${look}.css`] ?? derived[`../../../../brands/${look}/preset.css`] ?? ''
}

const read = new Map<string, Map<string, string>>()
/** Every token of a look: the defaults, then the preset. */
export function tokensOf(look: string): Map<string, string> {
  let tokens = read.get(look)
  if (!tokens) read.set(look, tokens = readTokens(`${tokensCss}\n${presetCss(look)}`))
  return tokens
}

/** The tokens one may take its value from, whichever screen and density each belongs to, the last one written first. */
export function namedBy(look: string, name: string): string[] {
  return [...`${tokensCss}\n${presetCss(look)}`.matchAll(new RegExp(`${name}:\\s*var\\((--ui-[\\w-]+)\\)\\s*;`, 'g'))].map(([, other]) => other!).reverse()
}

export const css = (rgb: Rgb): string => `rgb(${rgb.map(Math.round).join(' ')})`
/** One colour of a look in one theme; what is translucent lies on the surface. */
export const colour = (tokens: Map<string, string>, name: string, scheme: Scheme): Rgb => resolve(tokens, name, scheme, name === '--ui-surface' ? undefined : resolve(tokens, '--ui-surface', scheme))
/** The page ground of a look for both themes, to stand where the application will. */
export const groundOf = (look: string): string => {
  const tokens = tokensOf(look)
  return `light-dark(${css(colour(tokens, '--ui-bg', 'light'))}, ${css(colour(tokens, '--ui-bg', 'dark'))})`
}
