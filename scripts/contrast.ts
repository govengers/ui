// Measures the contrast of every declared text and surface pair in tokens.css and each preset,
// light and dark (D16). A claim in a comment is not a measurement; this is.
// A ground mixed with `transparent` (a track, a skeleton, selected text) is laid on the page's
// grounds first. A preset that leaves out a state, a chart colour or the raised ground fails: they
// would be neutral's, and eight looks would share one palette (`required`).
// The pairs and the arithmetic are in contrast-core.ts, which runs in a browser too.
// It also scans the style blocks of ui/ and pages/ (demos excluded) for a rule that paints
// `color: var(--ui-X)` on `background: var(--ui-Y)` where the pair is neither in `pairs` nor in
// `exemptPairs` (D85). It reads the declarations a rule holds itself, nested rules and at-rules
// included, `var()` with spaces or a fallback, and a background shorthand that starts with the
// token. A project has this script, too (`bun run contrast`): there it measures the one look that src/main.ts
// loads, with what the project sets after it. It does not see: a colour set in one rule on a ground set in another (a hover row, a
// parent's background), a ground that is not the first value of `background` (a gradient,
// `color-mix()`, a colour after an image), inline `style` attributes.

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { basename, join, relative } from 'node:path'
import { conditional, measureTokens, missing, pairs, readTokens, type Measurement } from './contrast-core'

export * from './contrast-core'

/** Pairs a component paints that are not measured, and why. */
export const exemptPairs: { fg: string; bg: string; why: string }[] = [
  { fg: '--ui-disabled-ink', bg: '--ui-sunk', why: 'disabled controls: inactive components are outside WCAG 2.2 SC 1.4.3' },
  { fg: '--ui-border-strong', bg: '--ui-surface-3', why: "a secondary Button's border on its own pressed ground: 2.46 to 2.75:1, 3:1 against the page outside kept; a press lasts as long as the finger" },
  // NavList's hooks hold no colour: AppShell fills them with the --ui-nav pairs, else the fallbacks are the page's pairs, and both are above.
  { fg: '--ui-nav-list-on-hover', bg: '--ui-nav-list-hover', why: 'hooks: --ui-on-nav-hover on --ui-nav-hover, or --ui-ink on --ui-surface-2' },
  { fg: '--ui-nav-list-on-count', bg: '--ui-nav-list-count', why: 'hooks: --ui-on-nav-count on --ui-nav-count, or --ui-muted on --ui-surface-2' },
  // The words of a Badge stand on a tint of what is under it, or on the full colour.
  ...['warning', 'danger'].map(state => ({ fg: '--ui-on-badge', bg: `--ui-badge-${state}`, why: 'measured on every ground in Badge.mounted.test.ts' })),
  { fg: '--ui-inbox-on-count', bg: '--ui-inbox-count', why: 'hooks: --ui-on-nav-signal on --ui-nav-signal, or --ui-on-accent on --ui-accent' },
]

/** The `color` and `background` token pairs of each rule in the style blocks of a .vue or .css source that nobody declared. */
export function undeclaredPairs(source: string): { fg: string; bg: string; selector: string }[] {
  const styles = /<style\b/.test(source) ? [...source.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].map(match => match[1]!).join('\n') : source
  const known = [...pairs, ...exemptPairs]
  const out: { fg: string; bg: string; selector: string }[] = []
  const rules = styleRules(styles.replace(/\/\*[\s\S]*?\*\//g, ''))
  // `background: var(--_ground); color: var(--_ink)` in one rule: the variants that set these two set a pair. A ground alone is that of a part inside.
  const both = rules.filter(({ body }) => /(?:^|[;\s])color\s*:/.test(body) && /(?:^|[;\s])background(?:-color)?\s*:/.test(body))
  const stands = new Map(both.flatMap(({ body }) => [...body.matchAll(/(?:^|;)\s*(color|background)(?:-color)?\s*:\s*var\(\s*(--_[\w-]+)\s*[,)]/g)].map(match => [match[2]!, match[1]!] as const)))
  for (const rule of rules) {
    let fg: string | undefined
    let bg: string | undefined
    const firm = new Set<string>()
    // The last declaration of a property wins, as in the cascade, unless one before it is `!important`; a value that does not start with a token is no pair.
    for (const declaration of rule.body.split(';')) {
      const match = /^\s*([\w-]+)\s*:\s*(.*?)\s*$/s.exec(declaration)
      if (!match || /^var\(\s*--_/.test(match[2]!)) continue
      const token = /^var\(\s*(--ui-[\w-]+)\s*[,)]/.exec(match[2]!)?.[1]
      const property = stands.get(match[1]!) ?? (match[1] === 'background-color' ? 'background' : match[1]!)
      if (/!\s*important$/.test(match[2]!)) firm.add(property)
      else if (firm.has(property)) continue
      if (property === 'color') fg = token
      else if (property === 'background') bg = token
    }
    if (fg && bg && !known.some(pair => pair.fg === fg && pair.bg === bg)) out.push({ fg, bg, selector: rule.selector })
  }
  return out
}

/** Every style rule with the declarations it holds itself: nested rules are split out with `&` resolved, an at-rule's declarations belong to the rule around it. */
function styleRules(css: string): { selector: string; body: string }[] {
  const out: { selector: string; body: string }[] = []
  const open: { selector: string; body: string }[] = []
  /** The innermost open style rule, skipping at-rules. */
  const outerSelector = () => [...open].reverse().find(rule => !rule.selector.startsWith('@'))?.selector
  let text = ''
  for (const char of css) {
    if (char === '{') {
      const end = text.lastIndexOf(';') + 1
      if (open.length > 0) open.at(-1)!.body += text.slice(0, end)
      const prelude = text.slice(end).trim().replace(/\s+/g, ' ')
      const outer = outerSelector()
      const selector = prelude.startsWith('@') || !outer ? prelude : prelude.includes('&') ? prelude.replaceAll('&', outer) : `${outer} ${prelude}`
      open.push({ selector, body: '' })
      text = ''
    } else if (char === '}') {
      const rule = open.pop()
      if (rule) {
        rule.body += text
        const outer = outerSelector()
        if (!rule.selector.startsWith('@')) out.push(rule)
        else if (outer) out.push({ selector: outer, body: rule.body })
      }
      text = ''
    } else {
      text += char
    }
  }
  return out
}

/** Every .vue and component .css under ui/ and pages/; demos, tokens, base styles, motion, fonts and presets are left out. */
function styleSources(root: string): string[] {
  return ['ui', 'pages'].flatMap(directory => readdirSync(join(root, directory), { recursive: true, encoding: 'utf8' }).map(path => join(root, directory, path)))
    .filter(path => (path.endsWith('.vue') && !path.endsWith('.demo.vue')) || (path.endsWith('.css') && !path.includes('/presets/') && !path.endsWith('/tokens.css') && !path.endsWith('/base.css') && !path.endsWith('/motion.css') && !path.includes('/fonts/')))
    .sort()
}

export function measure(root: string): (Measurement & { preset: string })[] {
  const base = readFileSync(join(root, 'ui', 'tokens.css'), 'utf8')
  return presetFiles(root).flatMap(({ preset, css }) => measureTokens(readTokens(`${base}\n${css}`)).map(result => ({ preset, ...result })))
}

function presetFiles(root: string): { preset: string; css: string }[] {
  const directory = join(root, 'ui', 'presets')
  // A project loads one look, and after it what it sets itself, in the folder or beside it: that is one look, whatever else lies there.
  const main = join(root, 'main.ts')
  if (existsSync(main)) {
    const loaded = [...readFileSync(main, 'utf8').matchAll(/^import ['"](\.\/[\w./-]+\.css)['"]/gm)].map(([, path]) => path!)
      .filter(path => !/^\.\/ui\/(tokens|base|pieces-base|motion|fonts\/[\w-]+)\.css$/.test(path) && existsSync(join(root, path)))
      .map(path => ({ name: basename(path, '.css'), css: path.startsWith('./ui/presets/') ? readFileSync(join(root, path), 'utf8') : ofRoot(readFileSync(join(root, path), 'utf8')) }))
      .filter(({ css }) => css.includes('--ui-'))
    return [{ preset: loaded.map(({ name }) => name).join('+') || 'tokens', css: loaded.map(({ css }) => css).join('\n') }]
  }
  return readdirSync(directory).filter(name => name.endsWith('.css')).sort().map(name => ({ preset: name.replace(/\.css$/, ''), css: readFileSync(join(directory, name), 'utf8') }))
}

/** Of a stylesheet of the application only what it says for the whole page: a token set on one box is that box's. */
function ofRoot(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/([^{};]*)\{[^{}]*\}/g, (rule, selector: string) => (/^\s*(:root|html)\b/.test(selector) ? rule : ''))
}

if (import.meta.main) {
  const above = join(import.meta.dir, '..')
  const root = existsSync(join(above, 'src', 'ui')) ? join(above, 'src') : above
  const results = measure(root)
  const failures = results.filter(result => !result.ok)
  for (const result of results) {
    if (!result.ok || process.argv.includes('--all')) {
      const limit = result.max === undefined ? `min ${result.min}` : `${result.min} to ${result.max}`
      console.log(`${result.ok ? 'ok  ' : 'FAIL'} ${result.preset.padEnd(8)} ${result.scheme.padEnd(5)} ${result.fg.padEnd(22)} on ${result.bg.padEnd(18)}${result.under ? ` over ${result.under}` : ''} ${result.ratio.toFixed(2)} (${limit})`)
    }
  }
  console.log(`${results.length - failures.length}/${results.length} pairs pass`)
  const left = presetFiles(root).flatMap(({ preset, css }) => missing(css).map(name => `${preset}.css: ${name}`))
  for (const line of left) console.log(line)
  console.log(`${left.length} tokens missing that every preset sets itself`)
  const hidden = presetFiles(root).flatMap(({ preset, css }) => conditional(css).map(line => `${preset}.css: ${line}`))
  for (const line of hidden) console.log(line)
  console.log(`${hidden.length} tokens a preset sets under a condition, where nothing here measures them`)
  const sources = styleSources(root)
  const undeclared = sources.flatMap(path => undeclaredPairs(readFileSync(path, 'utf8')).map(pair => ({ ...pair, path: relative(root, path) })))
  for (const pair of undeclared) console.log(`${pair.path}: ${pair.selector} ${pair.fg} on ${pair.bg}`)
  console.log(`${undeclared.length} undeclared pairs in ${sources.length} style sources (add the pair to \`pairs\` or, with a reason, to \`exemptPairs\`)`)
  if (failures.length > 0 || left.length > 0 || hidden.length > 0 || undeclared.length > 0) process.exit(1)
}
