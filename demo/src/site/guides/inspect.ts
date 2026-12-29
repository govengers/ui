// Which tokens an element of a running application wears: the rules of its stylesheets that match it
// are read for `var(--ui-...)`, the heaviest first, and a token counts only when its value is the one on the screen.
export type Part = 'Ground' | 'Ink' | 'Line' | 'Corner' | 'Shadow' | 'Size' | 'Letters'
export interface Worn { part: Part; token: string; value: string }
interface Rule { selector: string; style: CSSStyleDeclaration }

const parts: { part: Part; computed: string; declared: string[]; inherits?: true; width?: string; probe: string }[] = [
  { part: 'Ground', computed: 'background-color', declared: ['background-color', 'background'], probe: 'background-color' },
  { part: 'Ink', computed: 'color', declared: ['color'], inherits: true, probe: 'color' },
  ...([['bottom', 'block-end', 'block'], ['top', 'block-start', 'block'], ['left', 'inline-start', 'inline'], ['right', 'inline-end', 'inline']] as const).map(([side, edge, pair]) => ({
    part: 'Line' as const, computed: `border-${side}-color`, width: `border-${side}-width`, declared: [side, edge, pair].flatMap((name) => [`border-${name}`, `border-${name}-color`]).concat('border-color', 'border'), probe: 'border-bottom-color',
  })),
  { part: 'Corner', computed: 'border-start-start-radius', declared: ['border-radius'], probe: 'border-start-start-radius' },
  { part: 'Shadow', computed: 'box-shadow', declared: ['box-shadow'], probe: 'box-shadow' },
  { part: 'Size', computed: 'font-size', declared: ['font-size'], inherits: true, probe: 'font-size' },
  { part: 'Letters', computed: 'font-family', declared: ['font-family'], inherits: true, probe: 'font-family' },
]
/** Several texts as one name, a comma where the screen has room between them; of many the first few. */
export function called(seen: readonly string[], most = 28): string {
  const [first = '', ...rest] = seen
  let name = first
  for (const each of rest) {
    if (`${name}, ${each}`.length > most) return `${name} …`
    name += `, ${each}`
  }
  return name
}
/** The words of a part line by line, without what is closed; those for a screen reader only where there are no others. */
export function wordsIn(element: Element): string[] {
  const tidy = (texts: string[]): string[] => [...new Set(texts.map((each) => each.trim().replace(/\s+/g, ' ')).filter(Boolean))]
  const heard = tidy([...element.querySelectorAll('.ui-visually-hidden')].map((each) => each.textContent))
  const seen = tidy(((element as HTMLElement).innerText ?? '').split(/[\n\t]+/)).filter((each) => !heard.includes(each))
  return seen.length > 0 ? seen : heard
}

const nothing = new Set(['rgba(0, 0, 0, 0)', 'none', '0px', ''])
/** A square corner is a decision of the look, and its token is the one to change. */
const says = (part: Part, value: string): boolean => (part === 'Corner' ? value !== '' : !nothing.has(value))

function collect(rules: CSSRuleList, view: Window & typeof globalThis, outer: string, out: Rule[]): void {
  for (const rule of rules) {
    if (rule instanceof view.CSSStyleRule) {
      const selector = outer && rule.selectorText.includes('&') ? rule.selectorText.replaceAll('&', `:is(${outer})`) : rule.selectorText
      if (rule.style.cssText.includes('--ui-')) out.push({ selector, style: rule.style })
      if (rule.cssRules?.length) collect(rule.cssRules, view, selector, out)
    } else if (rule instanceof view.CSSMediaRule ? view.matchMedia(rule.conditionText).matches : rule instanceof view.CSSSupportsRule ? view.CSS.supports(rule.conditionText) : 'cssRules' in rule && !(rule instanceof view.CSSKeyframesRule)) collect((rule as CSSGroupingRule).cssRules, view, outer, out)
  }
}

function rulesOf(document: Document): Rule[] {
  const view = document.defaultView!
  const rules: Rule[] = []
  for (const sheet of document.styleSheets) {
    if (sheet.disabled || (sheet.media.mediaText && !view.matchMedia(sheet.media.mediaText).matches)) continue
    try { collect(sheet.cssRules, view, '', rules) } catch { /* a stylesheet of another origin */ }
  }
  return rules
}

/** The selectors of a list, which commas in brackets do not part. */
function listed(selector: string): string[] {
  const out = ['']
  let depth = 0
  for (const sign of selector) {
    depth += '(['.includes(sign) ? 1 : ')]'.includes(sign) ? -1 : 0
    if (sign === ',' && depth === 0) out.push('')
    else out[out.length - 1] += sign
  }
  return out.map((each) => each.trim())
}

/** What decides between two rules: ids before classes before elements. `:where()` counts nothing, `:is()`, `:not()` and `:has()` as much as the heaviest in them. */
export function weight(selector: string): number {
  let sum = 0
  let rest = ''
  for (let at = 0; at < selector.length; at += 1) {
    const [opens, name] = /^:([\w-]+)\(/.exec(selector.slice(at)) ?? []
    if (!opens) { rest += selector[at]; continue }
    let end = at + opens.length
    for (let depth = 1; depth > 0 && end < selector.length; end += 1) depth += selector[end] === '(' ? 1 : selector[end] === ')' ? -1 : 0
    if (name !== 'where') sum += ['is', 'not', 'has'].includes(name!) ? Math.max(...listed(selector.slice(at + opens.length, end - 1)).map(weight)) : 100
    at = end - 1
  }
  const count = (what: RegExp): number => rest.match(what)?.length ?? 0
  rest = rest.replace(/\[[^\]]*\]/g, '[]')
  return sum + 10000 * count(/#[\w-]+/g) + 100 * count(/\.[\w-]+|\[\]|(?<!:):(?!:)[\w-]+/g) + count(/::[\w-]+|(?:^|[\s>+~])[a-z][\w-]*/gi)
}
const matches = (element: Element, selector: string): boolean => { try { return element.matches(selector) } catch { return false } }
const heaviest = (element: Element, selector: string): number => Math.max(...listed(selector).filter((each) => matches(element, each)).map(weight))

/** The token another one is declared as, `--ui-primary: var(--ui-accent)`, in the declaration that wins on this screen: whoever changes that one changes both. */
export function sources(document: Document): (token: string) => string | undefined {
  const won = new Map<string, { heavy: number; text: string }>()
  for (const { selector, style } of rulesOf(document)) {
    const names = [...style].filter((name) => name.startsWith('--ui-'))
    if (names.length === 0 || !matches(document.documentElement, selector)) continue
    const heavy = heaviest(document.documentElement, selector)
    for (const name of names) if ((won.get(name)?.heavy ?? -1) <= heavy) won.set(name, { heavy, text: style.getPropertyValue(name).trim() })
  }
  return (token) => /^var\((--ui-[\w-]+)\)$/.exec(won.get(token)?.text ?? '')?.[1]
}

/** Reads the document once; ask again after another look or view. */
export function reader(document: Document): (element: Element) => Worn[] {
  const view = document.defaultView!
  const rules = rulesOf(document)
  const probe = document.createElement('i')
  probe.style.cssText = 'position: absolute; visibility: hidden; border: 1px solid;'

  return (element) => {
    document.body.append(probe)
    const found = parts.flatMap(({ part, computed, declared, inherits, width, probe: property }) => {
      // The ground lies on the next one that is painted, letters come from whoever set them.
      let from: Element | null = element
      const shown = (each: Element): string => view.getComputedStyle(each).getPropertyValue(computed)
      if (part === 'Ground') while (from?.parentElement && nothing.has(shown(from))) from = from.parentElement
      if (width && parseFloat(view.getComputedStyle(element).getPropertyValue(width)) === 0) return []
      const value = from ? shown(from) : ''
      if (!from || !says(part, value)) return []
      const tokens: { name: string; heavy: number }[] = []
      for (let each: Element | null = from; each; each = inherits && tokens.length === 0 ? each.parentElement : null) {
        for (const { selector, style } of rules) {
          const names = declared.flatMap((name) => [...style.getPropertyValue(name).matchAll(/var\((--ui-[\w-]+)/g)].map((match) => match[1]!))
          if (names.length > 0 && matches(each, selector)) { const heavy = heaviest(each, selector); tokens.push(...names.map((name) => ({ name, heavy }))) }
        }
      }
      // Of two that are as heavy the later one wins.
      const token = tokens.reverse().sort((a, b) => b.heavy - a.heavy).find(({ name }) => {
        probe.style.setProperty(property, `var(${name})`)
        const same = view.getComputedStyle(probe).getPropertyValue(property) === value
        probe.style.removeProperty(property)
        return same
      })?.name
      return token ? [{ part, token, value }] : []
    })
    probe.remove()
    // One line is enough: the first side that has one.
    return found.filter(({ part }, index) => found.findIndex((each) => each.part === part) === index)
  }
}
