// Which tokens an element of a running application wears: the rules of its stylesheets that match it
// are read for `var(--ui-...)`, and a token counts only when its value is the one on the screen.
export type Part = 'Ground' | 'Ink' | 'Line' | 'Corner' | 'Shadow' | 'Size' | 'Letters'
export interface Worn { part: Part; token: string; value: string }
interface Rule { selector: string; style: CSSStyleDeclaration }

const parts: { part: Part; computed: string; declared: string[]; inherits?: true; probe: string }[] = [
  { part: 'Ground', computed: 'background-color', declared: ['background-color', 'background'], probe: 'background-color' },
  { part: 'Ink', computed: 'color', declared: ['color'], inherits: true, probe: 'color' },
  { part: 'Line', computed: 'border-bottom-color', declared: ['border-block-end', 'border-block-end-color', 'border-bottom', 'border-bottom-color', 'border-color', 'border'], probe: 'border-bottom-color' },
  { part: 'Corner', computed: 'border-start-start-radius', declared: ['border-radius'], probe: 'border-start-start-radius' },
  { part: 'Shadow', computed: 'box-shadow', declared: ['box-shadow'], probe: 'box-shadow' },
  { part: 'Size', computed: 'font-size', declared: ['font-size'], inherits: true, probe: 'font-size' },
  { part: 'Letters', computed: 'font-family', declared: ['font-family'], inherits: true, probe: 'font-family' },
]
const nothing = new Set(['rgba(0, 0, 0, 0)', 'none', '0px', ''])
/** A square corner is a decision of the look, and its token is the one to change. */
const says = (part: Part, value: string): boolean => (part === 'Corner' ? value !== '' : !nothing.has(value))

function collect(rules: CSSRuleList, view: Window & typeof globalThis, outer: string, out: Rule[]): void {
  for (const rule of rules) {
    if (rule instanceof view.CSSStyleRule) {
      const selector = outer && rule.selectorText.includes('&') ? rule.selectorText.replaceAll('&', `:is(${outer})`) : rule.selectorText
      if (rule.style.cssText.includes('var(--ui-')) out.push({ selector, style: rule.style })
      if (rule.cssRules?.length) collect(rule.cssRules, view, selector, out)
    } else if (rule instanceof view.CSSMediaRule ? view.matchMedia(rule.conditionText).matches : 'cssRules' in rule && !(rule instanceof view.CSSKeyframesRule)) collect((rule as CSSGroupingRule).cssRules, view, outer, out)
  }
}

/** Reads the document once; ask again after another look or view. */
export function reader(document: Document): (element: Element) => Worn[] {
  const view = document.defaultView!
  const rules: Rule[] = []
  for (const sheet of document.styleSheets) {
    if (sheet.disabled || !view.matchMedia(sheet.media.mediaText || 'all').matches) continue
    try { collect(sheet.cssRules, view, '', rules) } catch { /* a stylesheet of another origin */ }
  }
  const probe = document.createElement('i')
  probe.style.cssText = 'position: absolute; visibility: hidden; border: 1px solid;'
  const matches = (element: Element, selector: string): boolean => { try { return element.matches(selector) } catch { return false } }

  return (element) => {
    document.body.append(probe)
    const found = parts.flatMap(({ part, computed, declared, inherits, probe: property }) => {
      // The ground lies on the next one that is painted, letters come from whoever set them.
      let from: Element | null = element
      const shown = (each: Element): string => view.getComputedStyle(each).getPropertyValue(computed)
      if (part === 'Ground') while (from?.parentElement && nothing.has(shown(from))) from = from.parentElement
      if (part === 'Line' && parseFloat(view.getComputedStyle(element).borderBottomWidth) === 0) return []
      const value = from ? shown(from) : ''
      if (!from || !says(part, value)) return []
      const tokens: string[] = []
      for (let each: Element | null = from; each; each = inherits && tokens.length === 0 ? each.parentElement : null) {
        for (const { selector, style } of rules) {
          const names = declared.flatMap((name) => [...style.getPropertyValue(name).matchAll(/var\((--ui-[\w-]+)/g)].map((match) => match[1]!))
          if (names.length > 0 && matches(each, selector)) tokens.push(...names)
        }
      }
      const token = tokens.reverse().find((name) => {
        probe.style.setProperty(property, `var(${name})`)
        const same = view.getComputedStyle(probe).getPropertyValue(property) === value
        probe.style.removeProperty(property)
        return same
      })
      return token ? [{ part, token, value }] : []
    })
    probe.remove()
    return found
  }
}
