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
//          margin, border or border width (border-color passes, and a border in forced colours); :hover also no transform,
//          translate, scale, rotate or inset, for the element would leave the pointer (D122). A rule with clip or clip-path is
//          a skip link that appears, and passes; so does the box of one that turns absolute, fixed or static
//   UL-014 a transition or animation names what it changes and takes its time from a token: no `all`, said or left
//          out (a time without a property is `all`), no literal time over 1 ms (a reduced-motion cut passes); a delay
//          property and an infinite animation are free, also an animation-duration set on its own in a <style> that holds
//          an infinite animation
//   UL-016 what travels, grows or turns on its way in or out (@starting-style, *-enter-from, *-leave-to, a keyframe of an
//          animation that ends) reads --ui-travel*, --ui-scale-in, --ui-motion or --ui-moves: reduced motion turns those to 0
//   UL-017 a pressed element keeps its place: :active sets no transform, translate, scale or rotate on it, or a click at its
//          edge is lost; move a part inside it
//   UL-018 no tracked capitals: no text-transform: uppercase, no letter-spacing above 0
//   UL-019 no coloured stripe at the side of a box: border-left, -right, -inline-start or -inline-end of 2px and more, or an
//          inset shadow in its place, in any colour but a line token (--ui-divider, --ui-border and their kind)
//   UL-021 no glass and no gradient text: backdrop-filter, background-clip: text
//   UL-022 no literal curve: cubic-bezier() and linear() with points stand in the tokens (--ui-ease, --ui-ease-out, --ui-ease-spring)
//   UL-024 below an element with :has() the last part names what it is about: a class, an attribute or an element, no `*` and no :not()
//          alone (`+` and `~` are free, and so is paper). Chromium keeps one list for all such rules, of what to work out anew when something comes, goes or changes in the
//          page; one that names nothing makes it everything, at every press. Name it, or turn it round: `.b > :not(.c):has(~ .d)`
//          instead of `.b:has(> .d) > :not(.c)`; or set a property on the element with :has() and read it in what stands in it
// Rule on every .vue and .css file, tokens.css, base.css and the presets among them (comments are not read):
//   UL-008 no var(--ui-x) without a fallback when no file under the linted directories declares or
//          names --ui-x: CSS drops such a declaration without a word; off when none of them holds a tokens.css
//   UL-015 no :dir(): Vite's CSS build rewrites it to :lang() with a list of languages, so right to left in
//          another language, or without lang, is missed; match [dir="rtl"] on an ancestor
// Rules on the template of every .vue file, demos included, read by Vue's own compiler:
//   UL-013 an icon-only Button (nothing in it but an icon, in its slot or as its content) carries label; aria-label shows no tooltip
//   UL-023 a Field around a RadioGroup, a CheckboxGroup, a SegmentedControl or several Checkboxes carries group: its label
//          belongs to one control otherwise, and names none of them
// Rules on a page (under a pages directory <Name>/<Name>.vue, a recipe copied for other records, Invoices/ListPage.vue,
// and what a route in a .ts beside that directory imports):
//   UL-010 the root, or the Page in it, carries data-page
//   UL-011 the page uses Page and PageHeader; where something else holds the h1, a comment says so: <!-- No PageHeader: why -->
//   UL-012 a submit or danger Button carries data-action
// With --strict: UL-020 no <style> block outside the ui directory (D47).
// tokens.css, base.css, the presets and fonts/ declare the values and are exempt from all but UL-008.
// UL-000: a file Vue cannot read has no rule checked, and says so. A directory that is not there, or one without a
// .vue or .css file, ends the run with 2: nothing looked at is not clean.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, dirname, join, relative, sep } from 'node:path'
import { parse } from 'vue/compiler-sfc'

export interface Finding { file: string; line: number; rule: string; message: string }

/** `known` holds every --ui-* name the linted files declare; without it UL-008 is off. */
export interface LintOptions { page: boolean; strict: boolean; insideUi: boolean; known?: ReadonlySet<string> | undefined }

export function lintSource(file: string, source: string, options: LintOptions): Finding[] {
  const findings: Finding[] = options.known ? unknownTokens(file, source, options.known) : []
  // A .css file next to a component (<style scoped src>) is one style block that begins on its first line.
  const { descriptor, errors } = file.endsWith('.css') ? { descriptor: { styles: [{ content: source, loc: { start: { line: 1 } } }], template: null }, errors: [] } : parse(source, { filename: file, sourceMap: false })
  if (errors.length > 0) findings.push({ file, line: 1, rule: 'UL-000', message: `not read: ${errors[0]!.message}` })
  for (const { content, loc } of descriptor.styles) {
    const first = loc.start.line
    const say = (line: number, rule: string, message: string) => findings.push({ file, line, rule, message })
    if (options.strict && !options.insideUi) say(first, 'UL-020', 'no <style> outside the ui directory (--strict)')
    // A comment or a quoted string is prose ("16 px on touch", content: "{"), not a value: blank it, keep the line numbers.
    const css = content.replace(/\/\*[\s\S]*?\*\/|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g, prose => prose.startsWith('/*') ? blank(prose) : prose[0] + ' '.repeat(prose.length - 2) + prose[0])
    const rules = rulesOf(css)
    for (const { offset, rule, message } of [...literals(rules), ...unguardedHover(rules), ...geometryOfStates(rules), ...motion(rules), ...travels(rules), ...pressed(rules), ...looks(rules), ...everything(rules)]) say(first + lineOf(css, offset) - 1, rule, message)
  }
  if (descriptor.template?.ast) findings.push(...markup(file, source, descriptor.template.ast as unknown as Node, options.page))
  return findings.sort((one, other) => one.line - other.line)
}

/** What of the compiler's tree the rules read: elements are type 1, texts 2, comments 3, attributes 6, directives 7. */
interface Node { type: number; tag?: string; content?: unknown; props?: Prop[]; children?: Node[]; loc: { start: { line: number } } }
interface Prop { type: number; name: string; arg?: { content: string }; exp?: { content: string }; value?: { content: string } }

/** UL-010 to UL-013 and UL-023: the names a page, its Buttons and its Fields carry. */
function markup(file: string, source: string, ast: Node, page: boolean): Finding[] {
  const within = (node: Node): Node[] => [...node.type === 1 ? [node] : [], ...(node.children ?? []).flatMap(within)]
  const elements = within(ast)
  const findings: Finding[] = []
  const say = (line: number, rule: string, message: string) => findings.push({ file, line, rule, message })
  /** An attribute as it is written: its text, the expression bound to it (`:label` alone binds what is called so), or undefined without one, also where it is bound to none. */
  const read = ({ props = [] }: Node, name: string): string | undefined => {
    const prop = props.find(prop => prop.type === 6 ? prop.name === name : prop.name === 'bind' && prop.arg?.content === name)
    if (prop?.type === 6) return prop.value?.content ?? ''
    const bound = prop && (prop.exp?.content.trim() ?? name)
    return bound === undefined || /^(undefined|null|false)$/.test(bound) ? undefined : bound.replace(/^(['"`])(.*)\1$/s, '$2')
  }
  /** A name that is written and says nothing is none: `label=""`. What an expression gives is not known here. */
  const says = (node: Node, name: string): boolean => (read(node, name) ?? '').trim() !== ''
  const bound = (node: Node, name: RegExp): boolean => node.props?.some(prop => prop.type === 7 && name.test(prop.name)) === true
  /** How many Checkboxes can stand in it at once: one of `v-if` and `v-else`, several of a `v-for`. */
  const boxes = (node: Node): number => {
    let [sum, chain] = [0, 0]
    for (const child of (node.children ?? []).filter(({ type }) => type === 1)) {
      const own = (child.tag === 'Checkbox' ? 1 : boxes(child)) * (bound(child, /^for$/) ? 2 : 1)
      if (bound(child, /^else(-if)?$/)) chain = Math.max(chain, own)
      else [sum, chain] = [sum + chain, own]
    }
    return sum + chain
  }
  for (const field of elements.filter(({ tag }) => tag === 'Field')) {
    const held = within(field).slice(1).map(({ tag }) => tag!)
    const several = held.find(tag => ['RadioGroup', 'CheckboxGroup', 'SegmentedControl'].includes(tag)) ?? (boxes(field) > 1 ? 'several Checkboxes' : undefined)
    if (several && read(field, 'group') === undefined) say(field.loc.start.line, 'UL-023', `a Field around ${several} carries group, or its label names nothing`)
  }
  const buttons = elements.filter(({ tag }) => tag === 'Button')
  for (const button of buttons) {
    const icon = (node: Node) => node.tag === 'template' && node.props?.some(({ name, arg }) => name === 'slot' && arg?.content === 'icon') === true
    // Without a word: blanks, comments, an Icon that has no label, and plain elements that hold nothing else.
    const mute = (node: Node): boolean => node.type === 3 || (node.type === 2 && String(node.content).trim() === '') || (node.type === 1 && !bound(node, /^(html|text)$/) && (
      node.tag === 'Icon' ? !says(node, 'label') : /^(?!img$|slot$)[a-z]/.test(node.tag!) && !says(node, 'aria-label') && node.children!.every(mute)))
    const signs = button.children!.some(node => icon(node) || within(node).some(({ tag }) => tag === 'Icon'))
    if (signs && button.children!.every(node => icon(node) || mute(node)) && !says(button, 'label')) say(button.loc.start.line, 'UL-013', 'an icon-only Button carries label')
  }
  if (!page) return findings
  if (!elements.some(node => (node.tag === 'Page' || ast.children!.includes(node)) && says(node, 'data-page'))) say(1, 'UL-010', 'a page root carries data-page="<area>.<page>"')
  if (!elements.some(({ tag }) => tag === 'Page') || !(elements.some(({ tag }) => tag === 'PageHeader') || /<!-- No PageHeader: \S/.test(source))) say(1, 'UL-011', 'a page uses Page and PageHeader, or says what holds its h1: <!-- No PageHeader: why -->')
  for (const button of buttons) {
    if ((read(button, 'type') === 'submit' || read(button, 'variant') === 'danger') && !says(button, 'data-action')) say(button.loc.start.line, 'UL-012', 'a submit or danger Button carries data-action')
  }
  return findings
}

/** One declaration block: its selector or at-rule, the offset where that starts, the heads around it, and what it declares itself. */
interface Rule {
  /** The block it stands in. */
  outer: Rule | undefined
  head: string
  /** The head as it reads alone, with the selectors it is nested in: `&.b` in `.a:active` is `:is(.a:active).b`. Empty for an at-rule. */
  selector: string
  offset: number
  around: string[]
  declarations: Declaration[]
}
/** `within` holds the at-rules between the rule and the declaration: `.a { @starting-style { ... } }`. */
interface Declaration { property: string; value: string; offset: number; within: string[] }
interface Said { offset: number; rule: string; message: string }

const isAt = (head: string): boolean => head.trim().startsWith('@')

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
      const head = css.slice(from, index)
      const rule: Rule = { outer: open.at(-1), head, selector: isAt(head) ? '' : nested(head.trim(), open.filter(outer => outer.selector).at(-1)?.selector), offset: from, around: open.map(outer => outer.head.trim()), declarations: [] }
      found.push(rule)
      open.push(rule)
    } else if (char === '}' || (char === ';' && depth === 0)) {
      const declaration = /^(\s*)([\w-]+)\s*:([\s\S]*)$/.exec(css.slice(from, index))
      // Inside a nested @media a declaration belongs to the rule around it; in @font-face to that at-rule.
      const at = open.reduce((last, rule, place) => isAt(rule.head) ? last : place, -1)
      const owner = open[at] ?? open.at(-1)
      if (declaration) owner?.declarations.push({ property: declaration[2]!.startsWith('--') ? declaration[2]! : declaration[2]!.toLowerCase(), value: declaration[3]!.trim(), offset: from + declaration[1]!.length, within: open.slice(at + 1).map(rule => rule.head.trim()) })
      if (char === '}') open.pop()
    } else continue
    from = index + 1
    depth = 0
  }
  return found
}

/** A selector as it reads outside of the rule it is nested in. */
function nested(head: string, parent: string | undefined): string {
  if (parent === undefined) return head
  return split(head, /,/).map(branch => branch.includes('&') ? branch.replaceAll('&', `:is(${parent})`) : `:is(${parent}) ${branch.trim()}`).join(', ')
}

/** UL-001 to UL-006 and UL-015: what is written out where a token belongs. Heads are read for lengths, as in @media. */
function literals(rules: Rule[]): Said[] {
  const lengths = (offset: number, text: string): Said[] => {
    const px = [...text.matchAll(/(-?\d*\.?\d+)px\b/gi)].map(match => match[1]!).filter(value => Math.abs(Number(value)) !== 0 && Math.abs(Number(value)) !== 1 && Math.abs(Number(value)) !== 2)
    return [
      ...(px.length > 0 ? [{ offset, rule: 'UL-002', message: `${px.join('px, ')}px: use a token or rem` }] : []),
      ...(/\dl?vh\b/i.test(text) ? [{ offset, rule: 'UL-006', message: 'vh: use dvh (svh for a fixed height)' }] : []),
    ]
  }
  const font = /^(var\(\s*--ui-font-[\w-]+\s*(,\s*var\(\s*--ui-font-[\w-]+\s*\)\s*)?\)|inherit)$/
  return rules.flatMap(({ head, offset, declarations }) => {
    const heads = offset + head.search(/\S/)
    return [
      ...(isAt(head) ? lengths(heads, head) : []),
      ...(/:dir\(/.test(head) ? [{ offset: heads, rule: 'UL-015', message: ':dir(): the build rewrites it to :lang(); match [dir="rtl"] on an ancestor' }] : []),
      ...declarations.flatMap(({ property, value, offset }) => {
        // The name of a file is no value: url(/logo-32px.svg).
        const written = replaceCalls(value, /(?<![\w-])url$/i, () => '')
        const plain = value.replace(/\s*!important$/i, '')
        const found: Said[] = lengths(offset, written)
        const say = (rule: string, message: string) => found.push({ offset, rule, message })
        if (/#[0-9a-f]{3,8}\b/i.test(written)) say('UL-001', 'hex colour: use a var(--ui-*) token')
        if (/\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/i.test(written)) say('UL-004', 'colour literal: use a var(--ui-*) token')
        if (property === 'font-family' && !font.test(plain)) say('UL-003', 'font-family: use a var(--ui-font-*) token')
        // Its family is all that follows the size: a second name after a comma, or the last word.
        if (property === 'font' && !/^(unset|initial|revert)$/.test(plain) && (split(plain, /,/).length > 1 || !font.test(split(plain, /\s/).at(-1) ?? ''))) say('UL-003', 'font: its family is a var(--ui-font-*) token, or inherit')
        if (/^font(-size)?$/.test(property) && /\d(px|rem|pt|vw)\b/i.test(value)) say('UL-005', 'literal font size: use var(--ui-text-*)')
        return found
      }),
    ]
  })
}

/** UL-007: every selector holding :hover with a declaration, its own or of a rule nested in it, that no @media with `hover: hover` guards, around it or inside. */
function unguardedHover(rules: Rule[]): Said[] {
  const inside = (rule: Rule | undefined, outer: Rule): boolean => rule !== undefined && (rule === outer || inside(rule.outer, outer))
  return rules
    .filter(rule => /:hover\b/.test(rule.head) && !isAt(rule.head) && rules.some(each => inside(each, rule) && each.declarations.some(({ within }) => ![...each.around, ...within].some(guards))))
    .map(rule => ({ offset: rule.offset + rule.head.search(/:hover\b/), rule: 'UL-007', message: 'unguarded :hover: wrap the rule in @media (hover: hover)' }))
}

/** UL-009: a layout property set by a state on the element that has it, and a move of a hovered element. */
function geometryOfStates(rules: Rule[]): Said[] {
  const boxes = /^(font-weight|font-size|letter-spacing|(padding|margin)(-[\w-]+)?|border(-(top|right|bottom|left|block|inline)(-(start|end))?)?(-width)?)$/
  const moves = /^(transform|translate|scale|rotate|inset(-[\w-]+)?|top|right|bottom|left)$/
  return rules.flatMap(({ selector, around, declarations }) => {
    if (!selector || declarations.some(({ property }) => /^clip(-path)?$/.test(property))) return []
    const hovered = hasState(selector, /:hover\b/)
    // Taken out of the flow or put back into it: a link that appears, not a box that grows.
    const placed = declarations.some(({ property, value }) => property === 'position' && /^(absolute|fixed|static)\b/.test(value))
    const stateful = !placed && (hovered || hasState(selector, /:focus(-within|-visible)?\b|:active\b(?!-)|\[aria-(selected|current)\b/))
    // Forced colours drop every ground: a line is what is left to mark the state with.
    return declarations.flatMap(({ property, value, offset, within }) => {
      const forced = [...around, ...within].some(outer => /forced-colors:\s*active/.test(outer))
      if (stateful && boxes.test(property) && !(forced && property.startsWith('border'))) return [{ offset, rule: 'UL-009', message: `${property} on a state shifts what is around it: use a colour, an outline or a shadow` }]
      if (hovered && moves.test(property) && !/^none\b/i.test(value)) return [{ offset, rule: 'UL-009', message: `${property} moves the hovered element away from the pointer: move a part inside it, or nothing` }]
      return []
    })
  })
}

/** Whether the animation at a place in the lists of a rule runs without end; a shorter list begins anew, as in CSS. `beside`: a declaration in the same block, for an at-rule in the rule says something else. */
function endlessBeside(declarations: Declaration[], beside: Declaration): (at: number) => boolean {
  const list = (property: string): string[] => split(declarations.filter(other => other.property === property && (other.within.length === 0 || other.within.join() === beside.within.join())).at(-1)?.value ?? '', /,/)
  const [counts, whole] = [list('animation-iteration-count'), list('animation')]
  const said = counts.length > 0 ? counts : whole
  return at => /\binfinite\b/.test(said[at % said.length] ?? '')
}
/** How many animations a rule names, for a list that is shorter than that. */
const namedIn = (declarations: Declaration[]): number => Math.max(0, ...declarations.filter(({ property }) => /^animation(-name)?$/.test(property)).map(({ value }) => split(value, /,/).length))

/** UL-014: `all` in a transition, and a time written out instead of read from a token. */
function motion(rules: Rule[]): Said[] {
  const looping = rules.some(({ declarations }) => declarations.some(({ property, value }) => /^animation(-iteration-count)?$/.test(property) && /\binfinite\b/.test(value)))
  // What a part of `transition` holds beside the property: numbers with their unit, curves, `allow-discrete`.
  const timing = /(?<![\w-])(-?\d*\.?\d+(ms|s)?|ease(-in|-out|-in-out)?|linear|step-(start|end)|normal|allow-discrete|!important)(?![\w-])/gi
  const every = (part: string): boolean => /\d(ms|s)\b|--ui-duration/i.test(part) && replaceCalls(part, /[\w-]+$/, () => ' ').replace(timing, '').trim() === ''
  // A transition of which no rule says what it is about; one that only makes another slower has its names there.
  const named = rules.some(({ declarations }) => declarations.some(({ property }) => /^transition(-property)?$/.test(property)))
  return rules.flatMap(({ declarations }) => {
    // A rule that sets only the duration (a slower spinner) changes an animation named elsewhere.
    const alone = looping && namedIn(declarations) === 0
    return declarations.flatMap(declaration => {
      const { property, value, offset } = declaration
      const kind = /^(transition|animation)(-duration|-property)?$/.exec(property)?.[1]
      if (!kind) return []
      const parts = split(value, /,/).map(part => replaceCalls(part, /(?<![\w-])var$/, () => ' '))
      const endless = endlessBeside(declarations, declaration)
      // A time counts for every animation it is given to: the first of two for the third one, too.
      const given = (at: number): number[] => Array.from({ length: Math.max(namedIn(declarations), parts.length) }, (_, place) => place).filter(place => place % parts.length === at)
      const timed = kind === 'animation' ? parts.filter((_, at) => !(alone && property === 'animation-duration') && !given(at).every(endless)) : parts
      const times = timed.flatMap(part => [...part.matchAll(/(?<![\w.-])(\d*\.?\d+)(ms|s)\b/gi)]).filter(match => Number(match[1]) * (match[2]!.toLowerCase() === 's' ? 1000 : 1) > 1)
      const all = kind === 'transition' && (parts.some(part => /(?<![\w-])all(?![\w-])/i.test(part)) || (property === 'transition' && split(value, /,/).some(every)) || (property === 'transition-duration' && !named && /[1-9]|--ui-duration/.test(value)))
      return [
        ...(all ? [{ offset, rule: 'UL-014', message: 'transition of all: name the properties that change' }] : []),
        ...(times.length > 0 ? [{ offset, rule: 'UL-014', message: `${times.map(match => match[0]).join(', ')}: use a var(--ui-duration-*) token` }] : []),
      ]
    })
  })
}

const moving = /^(transform|translate|scale|rotate)$/
const resting = {
  transform: /^(none|(\s*((translate|rotate|skew)([XYZ]|3d)?\(\s*0(\.0+)?([a-z]+|%)?(\s*,\s*0(\.0+)?([a-z]+|%)?)*\s*\)|scale([XYZ]|3d)?\(\s*(1(\.0+)?|100%)(\s*,\s*(1(\.0+)?|100%))*\s*\)))+)$/i,
  translate: /^(none|0(\.0+)?([a-z]+|%)?(\s+0(\.0+)?([a-z]+|%)?)*)$/i,
  scale: /^(none|(1(\.0+)?|100%)(\s+(1(\.0+)?|100%))*)$/i,
  rotate: /^(none|0(\.0+)?([a-z]+)?)$/i,
}
/** The place the box rests in: no move, no turn, its own size. */
const still = (property: string, value: string): boolean => resting[property as keyof typeof resting].test(value.replace(/\s*!important$/, ''))
/** Every part of it that is off the place, and of a function each of its arguments, reads a token which reduced motion turns to 0: a turn beside a way that does would stay, and so would the second axis. */
const standsStill = (property: string, value: string): boolean => split(value.replace(/\s*!important$/, ''), property === 'rotate' ? /,/ : /\s/).every(part => {
  const [, name, args] = /^\s*((?:translate|scale|skew)(?:[XYZ]|3d)?)\(([\s\S]*)\)\s*$/i.exec(part) ?? []
  const parts = property === 'transform' && name ? split(args!, /,/).map(arg => `${name}(${arg})`) : [part]
  return parts.every(each => still(property, each) || /--ui-(travel(-sm|-lg)?|scale-in|motion|moves)\b/.test(each))
})

/** UL-016: a start or an end off the resting place that the amplitude does not reach. */
function travels(rules: Rule[]): Said[] {
  const names = new Set(rules.map(({ head }) => /^\s*@keyframes\s+([\w-]+)/.exec(head)?.[1]))
  // Of the names in one list only those that say `infinite` themselves, or whose rule says it for all, loop; one that also runs once does not.
  const uses = rules.flatMap(({ declarations }) => declarations.filter(({ property }) => /^animation(-name)?$/.test(property)).flatMap(declaration => split(declaration.value, /,/).flatMap((part, at) =>
    (part.match(/[\w-]+/g) ?? []).filter(word => names.has(word)).map(name => ({ name, endless: endlessBeside(declarations, declaration)(at) })))))
  const loops = (name: string) => uses.some(use => use.name === name) && uses.every(use => use.name !== name || use.endless)
  return rules.flatMap(({ selector, around, declarations }) => {
    const keyframes = around.map(outer => /^@keyframes\s+([\w-]+)/.exec(outer)?.[1]).find(name => name !== undefined)
    const way = around.some(outer => outer.startsWith('@starting-style')) || /-(enter-from|leave-to)\b/.test(selector) || (keyframes !== undefined && !loops(keyframes))
    return declarations.filter(({ property, value, within }) => (way || within.some(at => at.startsWith('@starting-style'))) && moving.test(property) && !standsStill(property, value))
      .map(({ property, offset }) => ({ offset, rule: 'UL-016', message: `${property} on the way in or out: use var(--ui-travel*), var(--ui-scale-in) or a multiple of var(--ui-motion), so reduced motion stands still` }))
  })
}

/** UL-017: the box that takes the pointer moves away under it. */
function pressed(rules: Rule[]): Said[] {
  return rules.filter(({ selector }) => hasState(selector, /:active\b(?!-)/)).flatMap(({ declarations }) => declarations
    .filter(({ property, value }) => moving.test(property) && !still(property, value))
    .map(({ property, offset }) => ({ offset, rule: 'UL-017', message: `${property} on :active moves the box under the pointer and loses clicks at its edge: move a part inside it` })))
}

/** UL-018, UL-019, UL-021, UL-022: marks of a page nobody designed, and curves that are not the look's. */
function looks(rules: Rule[]): Said[] {
  // A length above 0, in calc() as well. One worked out from a token or taken away from is not known here.
  const wider = (value: string): boolean => /(?<![\w.-])\+?(?=[\d.]*[1-9])\d*\.?\d+[a-z]+/i.test(value) && !/var\(|-[\d.\s]/.test(value)
  const line = /var\(\s*--ui-(divider|border|border-strong|chart-grid|[a-z]+-(line|rule))\s*[,)]|\btransparent\b/
  const thick = (value: string): boolean => [...value.matchAll(/(?<![\w.-])(\d*\.?\d+)(px|rem|em)\b/g)].some(match => Number(match[1]) * (match[2] === 'px' ? 1 : 16) >= 2)
  return rules.flatMap(({ declarations }) => declarations.flatMap(({ property, value, offset }) => {
    const found: Said[] = []
    const say = (rule: string, message: string) => found.push({ offset, rule, message })
    if (property === 'text-transform' && /\buppercase\b/i.test(value)) say('UL-018', 'capitals: write the words in sentence case and set them apart by weight or ink')
    if (property === 'letter-spacing' && wider(value)) say('UL-018', 'letter-spacing above 0: leave it normal; tighten only display sizes, through --ui-tracking-display')
    const side = /^border-(left|right|inline|inline-start|inline-end)(-width)?$/.exec(property)
    // `border-width: 0 0 0 2px`: one side of the four, or both, and none above and below.
    const [top, right = top, bottom = top, left = right] = property === 'border-width' ? split(value, /\s/) : []
    const ofFour = top !== undefined && !thick(top) && !thick(bottom!) && (thick(left!) || thick(right!))
    if ((side && thick(value)) || ofFour) {
      // A width on its own takes the colour the rule names, the ink where it draws the line without one, and is a line drawn elsewhere otherwise.
      const named = declarations.filter(other => (/^border(-[a-z-]+)?-color$/.test(other.property) || /^border-(left|right|inline)(-(start|end))?$/.test(other.property))).map(other => other.value).join(' ')
      const colour = ofFour || side![2] ? named || (declarations.some(other => /^border(-[a-z-]+)?-style$/.test(other.property)) ? 'currentcolor' : 'transparent') : value
      if (!line.test(colour)) say('UL-019', `${property}: a coloured stripe at the side of a box; mark it with a ground, weight or an icon`)
    }
    if (property === 'box-shadow' && split(value, /,/).some(part => /\binset\b/.test(part) && /(^|\binset)\s*-?\d*\.?\d+(px|rem|em)\s+0(px)?\b/.test(part) && thick(part.replace(/-(?=\d)/g, '')) && !line.test(part))) say('UL-019', 'an inset shadow as a coloured stripe: mark the box with a ground, weight or an icon')
    if (/^(-webkit-)?backdrop-filter$/.test(property) && !/^none\b/.test(value)) say('UL-021', 'backdrop-filter: use a solid ground, --ui-raised or --ui-scrim')
    if (/^(-webkit-)?background(-clip)?$/.test(property) && /(^|\s)text(\s|,|$)/.test(value)) say('UL-021', 'background-clip: text: colour the text with an ink token')
    if (/\bcubic-bezier\(|\blinear\(/.test(value)) say('UL-022', 'a literal curve: use var(--ui-ease), var(--ui-ease-out) or var(--ui-ease-spring)')
    return found
  }))
}

/** UL-024: a rule for which the browser works out the whole page again and again. */
function everything(rules: Rule[]): Said[] {
  const named = (part: string): boolean => {
    let inside = false
    const own = replaceCalls(part, /:[\w-]+$/, (inner, name) => {
      if (/^:(is|where)$/.test(name) && split(inner, /,/).every(branch => named(split(branch.trim(), /[\s>+~]/).at(-1) ?? ''))) inside = true
      return ''
    })
    return inside || /[.#[\w]/.test(own.replace(/::?[\w-]+/g, ''))
  }
  const all = (selector: string): boolean => split(replaceCalls(selector, /:(deep|slotted|global)$/, inner => ` ${inner}`), /,/).some(branch => {
    // `.a:has(.b) + *` is about one beside it: what is joined by + and ~ to the last part counts as that part.
    const parts = split(branch.trim().replace(/\s*([>+~])\s*/g, '$1'), /[\s>]/)
    return !named(split(parts.at(-1) ?? '', /[+~]/).at(-1) ?? '') && parts.slice(0, -1).some(part => part.includes(':has('))
  })
  // What is for paper alone is not looked at on the screen.
  return rules.filter(({ selector, around, declarations }) => declarations.length > 0 && !around.some(outer => /^@media\s+print\b/.test(outer)) && all(selector))
    .map(({ head, offset }) => ({ offset: offset + head.search(/\S/), rule: 'UL-024', message: ':has() before a part that names nothing: the browser works out the whole page at every change; name the class or the element, or put :has() on the last part' }))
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

function lineOf(source: string, offset: number): number {
  return source.slice(0, offset).split('\n').length
}

/** Throws where a directory is missing or holds nothing to lint: a misspelt one would be clean for ever. */
export function lintDirectories(root: string, directories: string[], options: { strict: boolean; uiDirectory: string }): Finding[] {
  const files = directories.flatMap(directory => {
    const found = walk(join(root, directory)).filter(file => /\.(vue|css|ts)$/.test(file))
    if (!found.some(file => !file.endsWith('.ts'))) throw new Error(`${directory} holds no .vue or .css file`)
    return found
  })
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
    // tokens.css and presets declare the values and are exempt.
    if (file.endsWith('.css') && (parts.includes('presets') || parts.includes('fonts') || ['tokens.css', 'base.css'].includes(basename(file)))) return known ? unknownTokens(path, source, known) : []
    return lintSource(path, source, { page, strict: options.strict, insideUi, known })
  })
}

/** The files that the routes of a project lead to: `import('./pages/Invoices/Overdue.vue')` in a `.ts` beside `pages/`. */
function pagesOfRoutes(folder: string): string[] {
  const modules = existsSync(folder) ? readdirSync(folder).filter(file => file.endsWith('.ts')) : []
  return modules.flatMap(file => [...readFileSync(join(folder, file), 'utf8').matchAll(/['"](?:\.|@)\/(pages\/[^'"]+\.vue)['"]/g)].map(([, path]) => join(folder, path!)))
}

function walk(dir: string): string[] {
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
  let findings: Finding[]
  try {
    findings = lintDirectories(process.cwd(), directories, { strict, uiDirectory })
  } catch (problem) {
    console.error(`ui-lint: ${(problem as Error).message}`)
    process.exit(2)
  }
  for (const finding of findings) console.log(`${finding.file}:${finding.line}: ${finding.rule} ${finding.message}`)
  console.log(findings.length === 0 ? 'ui-lint: clean' : `ui-lint: ${findings.length} finding(s)`)
  if (findings.length > 0) process.exit(1)
}
