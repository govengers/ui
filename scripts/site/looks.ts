// The page of a look for an agent: what it is for, what goes with it, its letters, its colours in
// both themes with the contrast that was measured, its shape and its movement. The same as data
// in looks/<look>.json.

import { addressOf, home } from '../../demo/src/site/files/prompts'
import type { Look } from '../../demo/src/looks'
import { inkButtons, leadingOf, ownTokens } from '../../demo/src/site/guides/own'
import { measureTokens, pairs, readTokens, resolve, type Measurement } from '../contrast'
import { read, relative, type Collection } from './collection'

interface Pair { text: string; ground: string; light: number; dark: number; least: number }
export interface LookData {
  name: string
  suits: string
  idea: string
  shell: Look['shell']
  signIn: string
  start: string
  list: string
  item: string
  letters: { text: string; headings: string; code: string }
  /** Or the name of another one: its colour, whatever that is. */
  colours: Record<string, { light: string; dark: string } | string>
  /** What else the preset sets, as CSS; without the drawing, which is a picture and comes with the item. */
  shape: Record<string, string>
  contrast: Pair[]
}

const hex = (colour: readonly number[]): string => `#${colour.slice(0, 3).map(channel => Math.round(channel).toString(16).padStart(2, '0')).join('')}`
/** The first family of a font token. */
const family = (stack: string | undefined): string => /^"([^"]+)"/.exec(stack ?? '')?.[1] ?? 'the system font'

export function lookData(collection: Collection, look: Look): LookData {
  const css = read(collection, `ui/presets/${look.preset}.css`)
  const tokens = readTokens(`${read(collection, 'ui/tokens.css')}\n${css}`)
  const own = readTokens(css)
  const named = (name: string): string => /^var\((--ui-(?!(?:gray|blue|red|green|amber)-)[\w-]+)\)$/.exec(tokens.get(name) ?? '')?.[1] ?? name
  const colours: LookData['colours'] = {}
  for (const name of tokens.keys()) {
    if (/^--ui-(gray|blue|red|green|amber)-/.test(name)) continue
    try {
      // What lets through is shown on what lies under it: the entry one is at on the navigation, the rest on a card.
      const place = pairs.find(pair => pair.bg === name && pair.under)?.under ?? '--ui-surface'
      const under = (scheme: 'light' | 'dark') => resolve(tokens, place, scheme)
      const colour = { light: hex(resolve(tokens, name, 'light', under('light'))), dark: hex(resolve(tokens, name, 'dark', under('dark'))) }
      colours[name] = named(name) === name ? colour : named(name)
    } catch { /* a length, a face, a time */ }
  }
  const measured = measureTokens(tokens).filter(({ min }) => min >= 3)
  // A ground that lets through what lies under it is measured on each; the lowest is the one to know.
  const lowest = (scheme: string, { fg, bg }: Measurement): number => Math.min(...measured.filter(pair => pair.scheme === scheme && pair.fg === fg && pair.bg === bg).map(pair => pair.ratio))
  // What is another one by name (a strip in the page's ground, the word of a ghost Button in the ink) has that one's contrast:
  // it is said there, unless the page of the look shows the pair.
  const elsewhere = ({ fg, bg }: Measurement): boolean => !shown.some(([text, on]) => text === fg && on === bg) && measured.some(pair =>
    (pair.fg !== fg || pair.bg !== bg) && (pair.fg === fg || pair.fg === named(fg)) && pair.bg === named(bg))
  const contrast = measured.filter((pair, at) => pair.scheme === 'light' && !elsewhere(pair) && measured.findIndex(({ fg, bg }) => fg === pair.fg && bg === pair.bg) === at).flatMap((pair): Pair[] => {
    const dark = lowest('dark', pair)
    return dark < Infinity ? [{ text: pair.fg, ground: pair.bg, light: round(lowest('light', pair)), dark: round(dark), least: pair.min }] : []
  })
  return {
    name: look.preset,
    suits: look.suits,
    idea: ideaOf(css),
    shell: look.shell,
    signIn: look.pattern === 'none' ? 'LoginPage without an aside' : `LoginPage with <BrandPanel> in its aside slot (it draws: ${look.pattern})`,
    start: `${look.dashboard}${look.arrange ? ` with arrange="${look.arrange}"` : ''}${look.pictures ? ' with pictures' : ''}`,
    list: look.list,
    item: `${home}r/look-${look.preset}.json`,
    letters: { text: family(tokens.get('--ui-font-sans')), headings: family(tokens.get('--ui-font-display') === 'var(--ui-font-sans)' ? tokens.get('--ui-font-sans') : tokens.get('--ui-font-display')), code: family(tokens.get('--ui-font-mono')) },
    colours,
    shape: Object.fromEntries([...own].filter(([name]) => !(name in colours) && !name.startsWith('--ui-font-') && name !== '--ui-preset' && name !== '--ui-brand-pattern')),
    contrast,
  }
}

const colourOf = (data: LookData, token: string): { light: string; dark: string } => { const colour = data.colours[token]; return typeof colour === 'string' ? colourOf(data, colour) : colour ?? { light: '', dark: '' } }
const round = (ratio: number): number => Math.round(ratio * 10) / 10
/** What the preset says of itself in its first comment. */
const ideaOf = (css: string): string => (/^\/\*([\s\S]*?)\*\//.exec(css)?.[1] ?? '').replace(/^\s*\* ?/gm, '').replace(/\s+/g, ' ').replace(/^\s*preset: [\w-]+\.\s*/, '').replace(/\s*Tokens only[^.]*\.\s*$/, '').trim()

/** Where a brand's colour goes: into every token that wears the look's own, or half of the page stays in the old one. */
function brandColour(tokens: Map<string, string>): string {
  if (inkButtons(tokens)) return 'it goes into `--ui-chrome`, the one block of colour on a page. Buttons and links stay ink.'
  const worn = [...ownTokens(tokens, { colour: '#8a3ffc' }).keys()].map(name => `\`${name}\``).join(', ')
  return `it, and what is made of it, takes the place of the look's own in all of ${worn}, in light and dark, in a file after the preset.${leadingOf(tokens) === '--ui-primary' ? ' `--ui-accent` stays what says "chosen".' : ''} "Make it yours" on the page of this look works the values out and measures them; by hand, measure every pair (\`scripts/contrast.ts\` of the repository).`
}

/** The colours that carry a look, by the job they do. */
const roles: [string, string][] = [
  ['page', '--ui-bg'], ['card, table, field', '--ui-surface'], ['menu, dialog', '--ui-raised'], ['chosen row', '--ui-selected'],
  ['top bar', '--ui-chrome'], ['sidebar', '--ui-nav'], ['current entry', '--ui-nav-current'],
  ['text', '--ui-ink'], ['second text', '--ui-ink-2'], ['quiet text', '--ui-muted'], ['line', '--ui-border'], ['field line', '--ui-border-strong'],
  ['links', '--ui-link'], ['on, current', '--ui-accent'], ['primary Button', '--ui-primary'], ['focus ring', '--ui-focus'],
  ['danger', '--ui-danger'], ['success', '--ui-success'], ['warning', '--ui-warning'], ['in progress', '--ui-info'],
  ['one series', '--ui-chart'], ['series 1', '--ui-chart-1'], ['series 2', '--ui-chart-2'], ['series 3', '--ui-chart-3'], ['series 4', '--ui-chart-4'],
]
const shown: [string, string][] = [
  ['--ui-ink', '--ui-surface'], ['--ui-muted', '--ui-surface'], ['--ui-muted', '--ui-bg'], ['--ui-link', '--ui-surface'], ['--ui-accent', '--ui-surface'], ['--ui-on-primary', '--ui-primary'],
  ['--ui-on-nav', '--ui-nav'], ['--ui-on-nav-current', '--ui-nav-current'], ['--ui-danger', '--ui-surface'], ['--ui-border-strong', '--ui-surface'], ['--ui-focus', '--ui-bg'], ['--ui-chart', '--ui-surface'],
]

export function lookMarkdown(collection: Collection, look: Look, data = lookData(collection, look)): string {
  const address = `looks/${look.preset}.md`
  const card = (name: string): string => {
    const found = collection.cards.find(each => each.name === name)
    return found ? `[${name}](${relative(address, `${addressOf(found)}.md`)})` : name
  }
  const row = (...cells: (string | number)[]): string => `| ${cells.join(' | ')} |`
  const tokens = readTokens(`${read(collection, 'ui/tokens.css')}\n${read(collection, `ui/presets/${look.preset}.css`)}`)
  const { text, headings, code } = data.letters
  return `${[
    `# The look ${look.preset}`,
    `> ${look.suits}`,
    data.idea,
    '## Take it',
    [
      `- New or empty project: \`node copy.mjs start ${look.preset}\` ([copy.mjs](${home}copy.mjs)). It writes the frame, the look with its letters, the rules and a first page.`,
      `- Project with \`src/ui/\`: \`node copy.mjs look ${look.preset}\`, then the two imports in \`src/main.ts\`.`,
      `- See it: [the sample application in this look](${home}app/starter/?look=${look.preset}).`,
      `- One look for the whole product. Nothing below is changed per page.`,
      `- The product has a colour of its own: ${brandColour(tokens)}`,
    ].join('\n'),
    '## What goes with it',
    [
      row('Part', 'Take'), row('---', '---'),
      row('Frame', `${card('AppShell')} with \`layout="${look.shell}"\``),
      row('Start page', `${card(look.dashboard)}${look.arrange ? ` with \`arrange="${look.arrange}"\`` : ''}${look.pictures ? ' with `pictures`' : ''}`),
      row('Main list', card(look.list)),
      ...(look.pictures ? [row('A customer', `${card('DetailPage')} with \`pictures\``)] : []),
      row('Sign-in', look.pattern === 'none' ? `${card('LoginPage')} without an aside` : `${card('LoginPage')} with \`<BrandPanel>\` in its \`aside\` slot; the preset brings its drawing (${look.pattern})`),
    ].join('\n'),
    '## Letters',
    `Text: ${text}. Headings and the one large figure: ${headings === text ? 'the same' : headings}. Code and identifiers: ${code}. The files (OFL) are part of [look-${look.preset}.json](${data.item}); \`ui/fonts/${look.preset}.css\` declares them and is imported before the preset.`,
    '## Colours',
    'Use the token, never the value. What every token is for: [tokens](../ui/tokens.md).',
    [row('For', 'Token', 'Light', 'Dark'), row('---', '---', '---', '---'), ...roles.map(([role, token]) => { const colour = colourOf(data, token); return row(role, `\`${token}\``, colour.light, colour.dark) })].join('\n'),
    '## Contrast, measured',
    [row('On', 'Light', 'Dark', 'At least'), row('---', '---:', '---:', '---:'), ...shown.flatMap(([fg, bg]) => {
      const pair = data.contrast.find(each => each.text === fg && each.ground === bg)
      return pair ? [row(`\`${fg}\` on \`${bg}\``, pair.light, pair.dark, pair.least)] : []
    })].join('\n'),
    '## Shape and movement',
    `What this look sets beside its colours; the rest is the default of \`ui/tokens.css\`.\n\n\`\`\`css\n${Object.entries(data.shape).map(([name, value]) => `${name}: ${value};`).join('\n')}\n\`\`\``,
    `All values as data: [${look.preset}.json](${home}looks/${look.preset}.json).`,
  ].filter(Boolean).join('\n\n')}\n`
}
