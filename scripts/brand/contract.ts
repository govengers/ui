// Writes the project's DESIGN.md from the template's sections, filled with what the blend decided,
// and the plan that builds it with this collection.
import { startPage, type Look } from '../../demo/src/looks'
import { contrast } from '../contrast-core'
import type { Brand } from './brand'
import { parseHex } from './oklch'
import type { Match } from './look'
import type { Blend, Derived } from './preset'

const ratio = (a: string, b: string): string => `${contrast(parseHex(a), parseHex(b)).toFixed(1)}:1`

export interface Contract { brand: Brand; look: Look; match: Match; blend: Blend; derived: Derived; template: string; date: string; commit: string }

export function designMd({ brand, look, match, blend, derived, template, date, commit }: Contract): string {
  const light = (name: string): string => derived.tokens.get(name)!.light
  const dark = (name: string): string => derived.tokens.get(name)!.dark
  const faces = [...new Set([brand.type?.display, brand.type?.body].filter(face => face !== undefined).map(face => face.family))]
  const used = blend === 'accent' ? [] : faces
  // Rules, Exceptions and the mechanical sections stay as the template has them: one source.
  const section = (title: string): string => new RegExp(`## ${title}\\n[\\s\\S]*?(?=\\n## |$)`).exec(template)?.[0].trimEnd() ?? (() => { throw new Error(`templates/project/DESIGN.md has no "## ${title}"`) })()
  /** A place a logo stands on, with the variant it takes there. */
  const under = (name: string): string => [['light', light(name)], ['dark', dark(name)]].map(([theme, hex]) => `${hex} in ${theme} (${contrast(parseHex(hex!), parseHex('#ffffff')) >= contrast(parseHex(hex!), parseHex('#000000')) ? 'the variant for a dark ground' : 'the variant for a light ground'})`).join(', ')
  // As AppShell paints its bar: on the ground of the navigation where that stands at the side or at the top.
  const bar = look.shell === 'sidebar' || look.shell === 'top' ? '--ui-nav' : '--ui-chrome'
  const role = (use: string, tokens: string, name: string, on: string, note: string): string => `| ${use} | \`${tokens}\` | ${light(name)} | ${dark(name)} | ${ratio(light(name), light(on))} / ${ratio(dark(name), dark(on))} | ${note} |`

  return `# Design contract

The one look of this product. Every page is built against this file; \`ui-lint\` enforces the
mechanical part. Changing it is a decision, recorded below with a date.

## Direction

- Product: ${brand.product ?? '<one sentence: what it is and for whom>'}
- Tone: <one sentence: how it should feel to use>
- Three adjectives: ${brand.words?.length ? brand.words.join(', ') : '<calm, dense, precise>'}
- The user must never feel: <lost, rushed, unsure whether it saved>
- Brand sources: ${brand.sources.join('; ')}

The brand gives the hue, the marks, the faces and the shape; the look \`${look.preset}\` gives the
structure underneath: how light each ground is, how far text stands off, which parts are dark. A
marketing site sells once, this product is used all day: what the brand does with size, pictures
and motion stays on the website.

## Preset and tokens

- Preset: \`${brand.name}\` (derived with govengers/ui @ ${commit}, look \`${look.preset}\`, blend \`${blend}\`), file \`src/ui/presets/${brand.name}.css\`
- Why this look: ${match.reasons.length ? match.reasons.map(line => line.replace(/^\+ /, 'shares ').replace(/^- /, 'but ')).join(', ') : 'chosen by hand'}
- Shell: \`AppShell layout="${look.shell}"\`, set once in \`App.vue\`
- Themes: light and dark, following the system (\`useTheme\`, toggle in the user menu)
- Density: comfortable (compact on the monitor pages, if any)
- Token overrides (in the preset file, tokens only): all in the preset; change \`brand.json\` and derive again
- Fonts: ${used.length ? `${used.join(', ')}. Check the licence covers web embedding in an application, then self-host the files in \`src/ui/fonts/${brand.name}.css\` (rules: the design-direction workbook, stage 03); until then a system face of the same kind shows. The faces the brand leaves alone come` : 'the look\'s own,'} from \`src/ui/fonts/${look.preset}.css\` and the files it names (OFL)

### Brand to interface

| Use | Token | Light | Dark | Contrast light / dark | Note |
|-----|-------|-------|------|-----------------------|------|
${role('Primary Button', '--ui-primary', '--ui-primary', '--ui-on-primary', `text on it ${light('--ui-on-primary')} / ${dark('--ui-on-primary')}`)}
${role('Links, state', '--ui-accent', '--ui-accent', '--ui-bg', 'against the page')}
${derived.tokens.has('--ui-nav-current')
    ? role('Current page', '--ui-nav-current', '--ui-nav-current', '--ui-on-nav-current', `on the navigation ${light('--ui-nav')} / ${dark('--ui-nav')}`)
    : role('Current page', '--ui-on-nav-current', '--ui-on-nav-current', '--ui-nav', 'its name, written on the navigation without a plate')}
${role('Top bar, brand panel', '--ui-chrome', '--ui-chrome', '--ui-on-chrome', 'the largest brand surface')}
${role('Charts', '--ui-chart', '--ui-chart', '--ui-surface', 'one series; never red or green for a value\'s mood')}
${role('Text', '--ui-ink', '--ui-ink', '--ui-surface', '')}
${role('Page', '--ui-bg', '--ui-bg', '--ui-ink', 'text on it')}
${role('Delete', '--ui-danger-fill', '--ui-danger-fill', '--ui-on-danger-fill', 'not a brand colour, on purpose')}

### What the blend decided

${derived.notes.length ? derived.notes.map(note => `- ${note}`).join('\n') : '- Every brand colour works as it is.'}

## Page recipes in use

| Recipe | Pages |
|--------|-------|
| ${startPage(look)} | home.dashboard |
| ${look.list} | <the main list> |
| DetailPage | <its record> |
| SettingsPage | <settings.general> |
| LoginPage${look.pattern === 'none' ? '' : ', BrandPanel in `aside`'} | auth.login, in a project with sign-in |

${section('Rules')}

${section('Exceptions')}

## Implementation plan

Each step ends with something to look at; stop after any of them.

1. [ ] Confirm "Brand to interface" with whoever owns the brand, on the preview, light and dark.
2. [ ] \`ui-start\` with this file: it copies tokens, base, motion, the shell, \`src/ui/presets/${brand.name}.css\` and \`src/ui/fonts/${look.preset}.css\` with its files, and keeps this contract.
${used.length ? `3. [ ] Fonts: licence, woff2 files, \`@font-face\`, a table with digits on screen (${used.join(', ')}).` : `3. [ ] Fonts: the look's own letters show, not the system's.`}
4. [ ] Logo into the shell's \`brand\` slot, on ${under(bar)}, and into LoginPage${look.pattern === 'none' ? `, on the page, ${under('--ui-bg')}` : `, on its panel, ${under('--ui-chrome')}`}.
5. [ ] With sign-in only, LoginPage: one sentence about the product${look.pattern === 'none' ? '' : ` on the BrandPanel (${look.pattern}, from \`--ui-brand-pattern\`)`}.
6. [ ] ${look.list} and DetailPage for the main record, then ${look.dashboard} with the product's own figures, which lead to them (\`ui-page\` each).
7. [ ] SettingsPage, empty and error states in the product's words.
8. [ ] \`ui-review\` against this file, on a phone and in dark mode.

## Decisions

| Date | What changed | Why |
|------|--------------|-----|
| ${date} | derived from the brand (look \`${look.preset}\`, blend \`${blend}\`) | ${match.reasons.length ? 'closest shipped look' : 'look chosen by hand'} |
`
}
