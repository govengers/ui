// The mechanical anti-creep rules (D12, D89), run here on ui/ and pages/ and in a target project on
// src/ui/ and src/pages/. The file is copied into a target as is (D47); `scripts/template-check.ts`
// copies it into its scaffold the same way. Output is `path:line: RULE message`, exit 1 on any finding.
//
// Rules on every <style> block of a .vue file and every component .css file (comments and quoted strings are not read):
//   UL-001 no hex colour: use a var(--ui-*) token
//   UL-002 no px length except 0, 1px, 2px hairlines (also negative): use a token (rem, --ui-space-*, --ui-radius-*)
//   UL-003 no font-family but a var(--ui-font-*) token, with another one as its fallback at most
//   UL-004 no colour function (rgb, hsl, hwb, lab, lch, oklab, oklch, color()): use a token; color-mix() of tokens passes
//   UL-005 no font-size or font shorthand with a px, rem, pt or vw number: use var(--ui-text-*) (em, %, inherit pass)
//   UL-006 no vh: use dvh, or svh for a fixed height (a phone's browser bar makes 100vh taller than the screen)
//   UL-007 no :hover outside @media (hover: hover): a touch screen keeps :hover on the last element tapped;
//          a query with `not`, or a comma or `or` branch without the feature, is no guard
//   UL-009 a state does not change geometry. On the element that has the state (not a descendant or a pseudo-element of it):
//          :hover, :focus, :active, aria-selected and aria-current set no font-weight, font-size, letter-spacing, padding,
//          margin or border width; :hover also no transform, translate, scale, rotate or inset, for the element would
//          leave the pointer (D122). A rule with clip or clip-path is a skip link that appears, and passes;
//          so does the box of one that turns absolute, fixed or static
//   UL-014 a transition or animation names what it changes and takes its time from a token: no `all`, no literal
//          time over 1 ms (a reduced-motion cut passes); a delay property and an infinite animation are free,
//          also an animation-duration set on its own in a <style> that holds an infinite animation
//   UL-016 what travels, grows or turns on its way in or out (@starting-style, *-enter-from, *-leave-to, a keyframe of an
//          animation that ends) reads --ui-travel*, --ui-scale-in, --ui-motion or --ui-moves: reduced motion turns those to 0
//   UL-017 a pressed element keeps its place: :active sets no transform, translate, scale or rotate on it, or a click at its
//          edge is lost; move a part inside it
//   UL-018 no tracked capitals: no text-transform: uppercase, no letter-spacing above 0
//   UL-019 no coloured stripe at the side of a box: border-left, -right, -inline-start or -inline-end of 2px and more, or an
//          inset shadow in its place, in any colour but a line token (--ui-divider, --ui-border and their kind)
//   UL-021 no glass and no gradient text: backdrop-filter, background-clip: text
//   UL-022 no literal curve: cubic-bezier() and linear() with points stand in the tokens (--ui-ease, --ui-ease-out, --ui-ease-spring)
// Rule on every .vue and .css file, tokens.css, base.css and the presets among them (comments are not read):
//   UL-008 no var(--ui-x) without a fallback when no file under the linted directories declares or
//          names --ui-x: CSS drops such a declaration without a word; off when none of them holds a tokens.css
//   UL-015 no :dir(): Vite's CSS build rewrites it to :lang() with a list of languages, so right to left in
//          another language, or without lang, is missed; match [dir="rtl"] on an ancestor
// Rules on the template of every .vue file, demos included (HTML comments are not read):
//   UL-013 an icon-only Button (content only its icon slot) carries label; aria-label shows no tooltip
//   UL-023 a Field around a RadioGroup, a CheckboxGroup, a SegmentedControl or several Checkboxes carries group: its label
//          belongs to one control otherwise, and names none of them
// Rules on a page (under a pages directory <Name>/<Name>.vue, a recipe copied for other records, Invoices/ListPage.vue,
// and what a route in a .ts beside that directory imports):
//   UL-010 the root carries data-page
//   UL-011 the page uses Page and PageHeader; where something else holds the h1, a comment says so: <!-- No PageHeader: why -->
//   UL-012 a submit or danger Button carries data-action
// With --strict: UL-020 no <style> block outside the ui directory (D47).
// tokens.css, base.css, the presets and fonts/ declare the values and are exempt from all but UL-008.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, dirname, join, relative, sep } from 'node:path'

export interface Finding { file: string; line: number; rule: string; message: string }

/** `known` holds every --ui-* name the linted files declare; without it UL-008 is off. */
export interface LintOptions { page: boolean; strict: boolean; insideUi: boolean; known?: ReadonlySet<string> | undefined }

export function lintSource(file: string, source: string, options: LintOptions): Finding[] {
  const findings: Finding[] = options.known ? unknownTokens(file, source, options.known) : []
  for (const [start, , content] of blocks(source, 'style')) {
    if (options.strict && !options.insideUi) findings.push({ file, line: start + 1, rule: 'UL-020', message: 'no <style> outside the ui directory (--strict)' })
    // A comment or a quoted string is prose ("16 px on touch", content: "{"), not a value: blank it, keep the line numbers.
    const css = content.replace(/\/\*[\s\S]*?\*\/|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g, prose => prose.startsWith('/*') ? blank(prose) : prose[0] + ' '.repeat(prose.length - 2) + prose[0])
    css.split('\n').forEach((text, offset) => {
      const line = start + offset + 1
      if (/#[0-9a-f]{3,8}\b/i.test(text)) findings.push({ file, line, rule: 'UL-001', message: 'hex colour: use a var(--ui-*) token' })
      const px = [...text.matchAll(/(-?\d*\.?\d+)px\b/g)].map(match => match[1]).filter(value => !['0', '1', '2', '-1', '-2'].includes(value!))
      if (px.length > 0) findings.push({ file, line, rule: 'UL-002', message: `${px.join('px, ')}px: use a token or rem` })
      if (/font-family\s*:(?!\s*(var\(\s*--ui-font-[\w-]+\s*(,\s*var\(\s*--ui-font-[\w-]+\s*\)\s*)?\)|inherit)\s*(;|\}|$))/.test(text)) findings.push({ file, line, rule: 'UL-003', message: 'font-family: use a var(--ui-font-*) token' })
      if (/\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/i.test(text)) findings.push({ file, line, rule: 'UL-004', message: 'colour literal: use a var(--ui-*) token' })
      if (/\dvh\b/.test(text)) findings.push({ file, line, rule: 'UL-006', message: 'vh: use dvh (svh for a fixed height)' })
      if (/:dir\(/.test(text)) findings.push({ file, line, rule: 'UL-015', message: ':dir(): the build rewrites it to :lang(); match [dir="rtl"] on an ancestor' })
    })
    // Per declaration, so a value broken over lines counts; the font shorthand carries a size too.
    for (const match of css.matchAll(/(?<![\w-])font(-size)?\s*:([^;{}]*)/g)) {
      if (/\d(px|rem|pt|vw)\b/i.test(match[2]!)) findings.push({ file, line: start + lineOf(css, match.index!), rule: 'UL-005', message: 'literal font size: use var(--ui-text-*)' })
    }
    const rules = rulesOf(css)
    const report = (offset: number, rule: string, message: string) => findings.push({ file, line: start + lineOf(css, offset), rule, message })
    for (const offset of unguardedHover(rules)) report(offset, 'UL-007', 'unguarded :hover: wrap the rule in @media (hover: hover)')
    for (const { offset, message } of geometryOfStates(rules)) report(offset, 'UL-009', message)
    for (const { offset, message } of motion(rules)) report(offset, 'UL-014', message)
    for (const { offset, message } of travels(rules)) report(offset, 'UL-016', message)
    for (const { offset, message } of pressed(rules)) report(offset, 'UL-017', message)
    for (const { offset, rule, message } of looks(rules)) report(offset, rule, message)
  }
  const template = blocks(source, 'template')[0]
  // A commented-out Button is not a Button: blank HTML comments, keep the line numbers.
  const [start, , body] = template ? [template[0], template[1], template[2].replace(/<!--[\s\S]*?-->/g, blank)] : [0, 0, '']
  for (const match of body.matchAll(/<Button\b((?:[^>"']|"[^"]*"|'[^']*')*)>/g)) {
    const close = body.indexOf('</Button>', match.index!)
    const rest = close < 0 ? null : withoutIconSlot(body.slice(match.index! + match[0].length, close))
    const named = /\s(:|v-bind:)?label\s*=/.test(match[1]!.replace(/"[^"]*"|'[^']*'/g, '""'))
    if (rest?.trim() === '' && !named) findings.push({ file, line: start + lineOf(body, match.index!), rule: 'UL-013', message: 'an icon-only Button carries label' })
  }
  for (const match of body.matchAll(/<Field\b((?:[^>"']|"[^"]*"|'[^']*')*)(?<!\/)>/g)) {
    const held = body.slice(match.index! + match[0].length, body.indexOf('</Field>', match.index!))
    const several = /<(RadioGroup|CheckboxGroup|SegmentedControl)\b/.exec(held)?.[1] ?? ((held.match(/<Checkbox\b/g)?.length ?? 0) > 1 ? 'several Checkboxes' : undefined)
    const grouped = /\s(:|v-bind:)?group(?=[\s=]|$)/.test(match[1]!.replace(/"[^"]*"|'[^']*'/g, '""'))
    if (several && !grouped) findings.push({ file, line: start + lineOf(body, match.index!), rule: 'UL-023', message: `a Field around ${several} carries group, or its label names nothing` })
  }
  if (options.page) {
    if (!/data-page=/.test(body)) findings.push({ file, line: 1, rule: 'UL-010', message: 'a page root carries data-page="<area>.<page>"' })
    if (!/<Page\b/.test(body) || !/<PageHeader\b|<!-- No PageHeader: \S/.test(source)) findings.push({ file, line: 1, rule: 'UL-011', message: 'a page uses Page and PageHeader, or says what holds its h1: <!-- No PageHeader: why -->' })
    for (const match of body.matchAll(/<Button\b[^>]*>/g)) {
      const tag = match[0]
      if ((/type="submit"/.test(tag) || /variant="danger"/.test(tag)) && !/data-action=/.test(tag)) {
        findings.push({ file, line: start + lineOf(body, match.index!), rule: 'UL-012', message: 'a submit or danger Button carries data-action' })
      }
    }
  }
  return findings
}

/** One declaration block: its selector or at-rule, the offset where that starts, the heads around it, and what it declares itself. */
interface Rule { head: string; offset: number; around: string[]; declarations: Declaration[] }
interface Declaration { property: string; value: string; offset: number }

/** Every block of a stylesheet whose comments and strings are blanked, read by brace depth, so nested at-rules and nested rules count. */
function rulesOf(css: string): Rule[] {
  const found: Rule[] = []
  const open: Rule[] = []
  let from = 0
  let depth = 0
  for (let index = 0; index < css.length; index += 1) {
    const char = css[index]
    if (char === '(') depth += 1
    else if (char === ')') depth -= 1
    if (char === '{') {
      const rule = { head: css.slice(from, index), offset: from, around: open.map(outer => outer.head.trim()), declarations: [] }
      found.push(rule)
      open.push(rule)
    } else if (char === '}' || (char === ';' && depth === 0)) {
      const declaration = /^(\s*)([\w-]+)\s*:([\s\S]*)$/.exec(css.slice(from, index))
      // Inside a nested @media a declaration belongs to the rule around it.
      const owner = [...open].reverse().find(rule => !rule.head.trim().startsWith('@'))
      if (declaration) owner?.declarations.push({ property: declaration[2]!, value: declaration[3]!.trim(), offset: from + declaration[1]!.length })
      if (char === '}') open.pop()
    } else continue
    from = index + 1
    depth = 0
  }
  return found
}

/** Offsets of every selector holding :hover that no enclosing @media with `hover: hover` guards. */
function unguardedHover(rules: Rule[]): number[] {
  return rules
    .filter(rule => /:hover\b/.test(rule.head) && !rule.head.trim().startsWith('@') && !rule.around.some(guards))
    .map(rule => rule.offset + rule.head.search(/:hover\b/))
}

/** UL-009: a layout property set by a state on the element that has it, and a move of a hovered element. */
function geometryOfStates(rules: Rule[]): { offset: number; message: string }[] {
  const boxes = /^(font-weight|font-size|letter-spacing|(padding|margin)(-[\w-]+)?|border(-[\w-]+)?-width)$/
  const moves = /^(transform|translate|scale|rotate|inset(-[\w-]+)?|top|right|bottom|left)$/
  return rules.flatMap(({ head, declarations }) => {
    if (head.trim().startsWith('@') || declarations.some(({ property }) => /^clip(-path)?$/.test(property))) return []
    const hovered = hasState(head, /:hover\b/)
    // Taken out of the flow or put back into it: a link that appears, not a box that grows.
    const placed = declarations.some(({ property, value }) => property === 'position' && /^(absolute|fixed|static)\b/.test(value))
    const stateful = !placed && (hovered || hasState(head, /:focus(-within|-visible)?\b|:active\b(?!-)|\[aria-(selected|current)\b/))
    return declarations.flatMap(({ property, value, offset }) => {
      if (stateful && boxes.test(property)) return [{ offset, message: `${property} on a state shifts what is around it: use a colour, an outline or a shadow` }]
      if (hovered && moves.test(property) && !/^none\b/.test(value)) return [{ offset, message: `${property} moves the hovered element away from the pointer: move a part inside it, or nothing` }]
      return []
    })
  })
}

/** UL-014: `all` in a transition, and a time written out instead of read from a token. */
function motion(rules: Rule[]): { offset: number; message: string }[] {
  const loops = (declarations: Declaration[], from: RegExp) => declarations.some(({ property, value }) => from.test(property) && /\binfinite\b/.test(value))
  const looping = rules.some(rule => loops(rule.declarations, /^animation(-iteration-count)?$/))
  return rules.flatMap(({ declarations }) => {
    // A rule that sets only the duration (a slower spinner) changes an animation named elsewhere.
    const alone = looping && !declarations.some(({ property }) => /^animation(-name)?$/.test(property))
    const infinite = (property: string) => loops(declarations, /^animation-iteration-count$/) || (property === 'animation-duration' && (alone || loops(declarations, /^animation$/)))
    return declarations.flatMap(({ property, value, offset }) => {
      const kind = /^(transition|animation)(-duration|-property)?$/.exec(property)?.[1]
      if (!kind) return []
      const parts = split(value, /,/).map(part => replaceCalls(part, /(?<![\w-])var$/, () => ' '))
      const timed = kind === 'animation' ? parts.filter(part => !infinite(property) && !/\binfinite\b/.test(part)) : parts
      const times = timed.flatMap(part => [...part.matchAll(/(?<![\w.-])(\d*\.?\d+)(ms|s)\b/gi)]).filter(match => Number(match[1]) * (match[2]!.toLowerCase() === 's' ? 1000 : 1) > 1)
      return [
        ...(kind === 'transition' && parts.some(part => /(?<![\w-])all(?![\w-])/.test(part)) ? [{ offset, message: 'transition of all: name the properties that change' }] : []),
        ...(times.length > 0 ? [{ offset, message: `${times.map(match => match[0]).join(', ')}: use a var(--ui-duration-*) token` }] : []),
      ]
    })
  })
}

const moving = /^(transform|translate|scale|rotate)$/
/** Values that stand still: none, or the resting place written out. */
const still = /^(none|0(px)?( 0(px)?)*|1|1 1)$/

/** UL-016: a start or an end off the resting place that the amplitude does not reach. */
function travels(rules: Rule[]): { offset: number; message: string }[] {
  const endless = new Set(rules.flatMap(rule => rule.declarations).filter(({ property, value }) => /^animation(-name)?$/.test(property) && (/\binfinite\b/.test(value))).flatMap(({ value }) => value.match(/[\w-]+/g) ?? []))
  return rules.flatMap(({ head, around, declarations }) => {
    const keyframes = around.map(outer => /^@keyframes\s+([\w-]+)/.exec(outer)?.[1]).find(name => name !== undefined)
    const way = around.some(outer => outer.startsWith('@starting-style')) || /-(enter-from|leave-to)\b/.test(head) || (keyframes !== undefined && !endless.has(keyframes))
    if (!way) return []
    return declarations.filter(({ property, value }) => moving.test(property) && !still.test(value) && !/--ui-(travel(-sm|-lg)?|scale-in|motion|moves)\b/.test(value))
      .map(({ property, offset }) => ({ offset, message: `${property} on the way in or out: use var(--ui-travel*), var(--ui-scale-in) or a multiple of var(--ui-motion), so reduced motion stands still` }))
  })
}

/** UL-017: the box that takes the pointer moves away under it. */
function pressed(rules: Rule[]): { offset: number; message: string }[] {
  return rules.filter(({ head }) => !head.trim().startsWith('@') && hasState(head, /:active\b(?!-)/)).flatMap(({ declarations }) => declarations
    .filter(({ property, value }) => moving.test(property) && !still.test(value))
    .map(({ property, offset }) => ({ offset, message: `${property} on :active moves the box under the pointer and loses clicks at its edge: move a part inside it` })))
}

/** UL-018, UL-019, UL-021, UL-022: marks of a page nobody designed, and curves that are not the look's. */
function looks(rules: Rule[]): { offset: number; rule: string; message: string }[] {
  const line = /var\(\s*--ui-(divider|border|border-strong|chart-grid|[a-z]+-(line|rule))\s*[,)]|\btransparent\b/
  const thick = (value: string): boolean => [...value.matchAll(/(?<![\w.-])(\d*\.?\d+)(px|rem|em)\b/g)].some(match => Number(match[1]) * (match[2] === 'px' ? 1 : 16) >= 2)
  return rules.flatMap(({ declarations }) => declarations.flatMap(({ property, value, offset }) => {
    const found: { offset: number; rule: string; message: string }[] = []
    const say = (rule: string, message: string) => found.push({ offset, rule, message })
    if (property === 'text-transform' && /\buppercase\b/.test(value)) say('UL-018', 'capitals: write the words in sentence case and set them apart by weight or ink')
    if (property === 'letter-spacing' && /^\+?(?=[\d.]*[1-9])\d*\.?\d+[a-z]+/.test(value)) say('UL-018', 'letter-spacing above 0: leave it normal; tighten only display sizes, through --ui-tracking-display')
    const side = /^border-(left|right|inline|inline-start|inline-end)(-width)?$/.exec(property)
    if (side && thick(value)) {
      const colour = side[2] ? declarations.filter(other => /^border(-[a-z-]+)?-color$/.test(other.property)).map(other => other.value).join(' ') || 'transparent' : value
      if (!line.test(colour)) say('UL-019', `${property}: a coloured stripe at the side of a box; mark it with a ground, weight or an icon`)
    }
    if (property === 'box-shadow' && split(value, /,/).some(part => /\binset\b/.test(part) && /(^|\binset)\s*-?\d*\.?\d+(px|rem|em)\s+0(px)?\b/.test(part) && thick(part.replace(/-(?=\d)/g, '')) && !line.test(part))) say('UL-019', 'an inset shadow as a coloured stripe: mark the box with a ground, weight or an icon')
    if (/^(-webkit-)?backdrop-filter$/.test(property) && !/^none\b/.test(value)) say('UL-021', 'backdrop-filter: use a solid ground, --ui-raised or --ui-scrim')
    if (/^(-webkit-)?background(-clip)?$/.test(property) && /(^|\s)text(\s|,|$)/.test(value)) say('UL-021', 'background-clip: text: colour the text with an ink token')
    if (/\bcubic-bezier\(|\blinear\(/.test(value)) say('UL-022', 'a literal curve: use var(--ui-ease), var(--ui-ease-out) or var(--ui-ease-spring)')
    return found
  }))
}

/** True when the element a selector ends in (any comma branch) carries `state` itself; :not() and :has() do not count, :is() and :where() are looked into. */
function hasState(selector: string, state: RegExp): boolean {
  // `.a:deep(.b)` is `.a .b` once Vue has compiled it.
  const plain = replaceCalls(selector, /:(deep|slotted|global)$/, inner => ` ${inner}`)
  return split(plain, /,/).some(branch => {
    const last = split(branch.trim(), /[\s>+~]/).at(-1) ?? ''
    if (/::|:(before|after)\b/.test(last)) return false
    let inside = false
    const own = replaceCalls(last, /:[\w-]+$/, (inner, name) => {
      if ((name === ':is' || name === ':where') && hasState(inner, state)) inside = true
      return ''
    })
    return inside || state.test(own)
  })
}

/** Replaces every `name(...)` whose name (the text before the parenthesis) matches, read to the balanced closing one; attribute selectors keep theirs. */
function replaceCalls(text: string, name: RegExp, replace: (inner: string, name: string) => string): string {
  let out = ''
  for (let index = 0; index < text.length; index += 1) {
    const match = text[index] === '(' ? name.exec(out) : null
    if (!match) { out += text[index]; continue }
    const end = closing(text, index)
    out = out.slice(0, match.index) + replace(text.slice(index + 1, end), match[0])
    index = end
  }
  return out
}

/** The offset of the parenthesis that closes the one at `start`, or the end of the text. */
function closing(text: string, start: number): number {
  let depth = 0
  for (let index = start; index < text.length; index += 1) {
    if (text[index] === '(') depth += 1
    else if (text[index] === ')' && --depth === 0) return index
  }
  return text.length
}

/** Splits at every character that matches, outside parentheses and brackets; empty parts are dropped. */
function split(text: string, at: RegExp): string[] {
  const parts = ['']
  let depth = 0
  for (const char of text) {
    if (char === '(' || char === '[') depth += 1
    else if (char === ')' || char === ']') depth -= 1
    if (depth === 0 && at.test(char)) parts.push('')
    else parts[parts.length - 1] += char
  }
  return parts.filter(part => part.trim() !== '')
}

/** An @media that never matches a touch screen: every branch (comma or `or`) holds `hover: hover`, none is negated. */
function guards(head: string): boolean {
  return /^@media\b/.test(head) && head.slice(6).split(/,|\bor\b/).every(branch => /(?<![\w-])hover\s*:\s*hover\b/.test(branch) && !/\bnot\b/.test(branch))
}

/** The content of a Button without its icon slot (`#icon` or `v-slot:icon`, to its balanced closing tag); null without one. */
function withoutIconSlot(content: string): string | null {
  const slot = /<template\s+(#|v-slot:)icon\b[^>]*>/.exec(content)
  if (!slot) return null
  const tags = /<template\b[^>]*>|<\/template>/g
  tags.lastIndex = slot.index + slot[0].length
  let depth = 1
  for (let tag = tags.exec(content); tag; tag = tags.exec(content)) {
    depth += tag[0].startsWith('</') ? -1 : 1
    if (depth === 0) return content.slice(0, slot.index) + content.slice(tag.index + tag[0].length)
  }
  return null
}

/** UL-008: every token read without a fallback that nothing declares, in the styles, the template and the script alike. */
function unknownTokens(file: string, source: string, known: ReadonlySet<string>): Finding[] {
  const text = withoutComments(source)
  return [...text.matchAll(/var\(\s*(--ui-[\w-]+)\s*\)/g)].filter(match => !known.has(match[1]!)).map(match => (
    { file, line: lineOf(text, match.index!), rule: 'UL-008', message: `${match[1]} is declared in none of the linted files: bring it over from the collection's tokens.css, or fix the name` }
  ))
}

/** The --ui-* names a file declares (`--ui-x:`, `@property --ui-x`) or names in quotes (a style binding, setProperty). */
export function tokenNames(source: string): string[] {
  return [...withoutComments(source).matchAll(/(--ui-[\w-]+)\s*:|@property\s+(--ui-[\w-]+)|(['"`])(--ui-[\w-]+)\3/g)].map(match => (match[1] ?? match[2] ?? match[4])!)
}

/** CSS, HTML and line comments blanked; a string keeps its text, so a glob or a URL in it opens no comment. */
function withoutComments(source: string): string {
  return source.replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|(?<=^|\s)\/\/.*/gm, part => /^["']/.test(part) ? part : blank(part))
}

/** Spaces for every character but line breaks, so offsets and line numbers stay. */
function blank(text: string): string {
  return text.replace(/[^\n]/g, ' ')
}

/** [start, end, content] of every <tag> block: start is the 0-based line of the opening tag's `>`, where content begins; end is exclusive. The root template runs to the last closing tag at column 0 (nested templates inside). */
function blocks(source: string, tag: string): [number, number, string][] {
  const out: [number, number, string][] = []
  const pattern = tag === 'template'
    ? new RegExp(`^<${tag}\\b[^>]*>([\\s\\S]*)^</${tag}>`, 'gm')
    : new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, 'g')
  for (const match of source.matchAll(pattern)) {
    const start = lineOf(source, match.index! + match[0].indexOf('>') + 1) - 1
    out.push([start, start + match[1]!.split('\n').length, match[1]!])
  }
  return out
}

function lineOf(source: string, offset: number): number {
  return source.slice(0, offset).split('\n').length
}

export function lintDirectories(root: string, directories: string[], options: { strict: boolean; uiDirectory: string }): Finding[] {
  const files = directories.flatMap(directory => walk(join(root, directory))).filter(file => /\.(vue|css|ts)$/.test(file))
  const known = files.some(file => file.endsWith(`${sep}tokens.css`)) ? new Set(files.flatMap(file => tokenNames(readFileSync(file, 'utf8')))) : undefined
  const routed = new Set(directories.filter(directory => basename(directory) === 'pages').flatMap(directory => pagesOfRoutes(dirname(join(root, directory)))))
  return files.filter(file => !file.endsWith('.ts')).flatMap(file => {
    const path = relative(root, file)
    const parts = path.split(sep)
    const insideUi = path.startsWith(options.uiDirectory + sep)
    const source = readFileSync(file, 'utf8')
    // <Name>/<Name>.vue is the page; a recipe may split sub-components next to it (D22). One copied for the records of a
    // project, Invoices/ListPage.vue, says so in its first line, and any other is known by its route.
    const own = basename(file, '.vue')
    const page = file.endsWith('.vue') && parts.includes('pages') && (own === parts.at(-2) || routed.has(file) || source.startsWith(`<!-- govengers/ui ${own} @`))
    // A .css file next to a component (<style scoped src>) is one style block; tokens.css and presets declare the values and are exempt.
    // No newline after <style>: a finding's line is the line in the .css file.
    const wrapped = file.endsWith('.css') ? `<style>${source}</style>` : source
    if (file.endsWith('.css') && (parts.includes('presets') || parts.includes('fonts') || file.endsWith('tokens.css') || file.endsWith('base.css'))) return known ? unknownTokens(path, source, known) : []
    return lintSource(path, wrapped, { page, strict: options.strict, insideUi, known })
  })
}

/** The files that the routes of a project lead to: `import('./pages/Invoices/Overdue.vue')` in a `.ts` beside `pages/`. */
function pagesOfRoutes(folder: string): string[] {
  const modules = existsSync(folder) ? readdirSync(folder).filter(file => file.endsWith('.ts')) : []
  return modules.flatMap(file => [...readFileSync(join(folder, file), 'utf8').matchAll(/['"](?:\.|@)\/(pages\/[^'"]+\.vue)['"]/g)].map(([, path]) => join(folder, path!)))
}

function walk(dir: string): string[] {
  try { statSync(dir) } catch { return [] }
  return readdirSync(dir).flatMap(entry => {
    const path = join(dir, entry)
    return statSync(path).isDirectory() ? walk(path) : [path]
  })
}

if (import.meta.main) {
  const strict = process.argv.includes('--strict')
  const directories = process.argv.slice(2).filter(argument => !argument.startsWith('--'))
  if (directories.length === 0) {
    console.error('usage: bun ui-lint.ts [--strict] <dir> [<dir>...]   e.g. ui pages  or  src/ui src/pages')
    process.exit(2)
  }
  const uiDirectory = directories.find(directory => directory === 'ui' || directory.endsWith('/ui')) ?? 'ui'
  const findings = lintDirectories(process.cwd(), directories, { strict, uiDirectory })
  for (const finding of findings) console.log(`${finding.file}:${finding.line}: ${finding.rule} ${finding.message}`)
  console.log(findings.length === 0 ? 'ui-lint: clean' : `ui-lint: ${findings.length} finding(s)`)
  if (findings.length > 0) process.exit(1)
}
