// base.css for an app that has styles of its own: the same rules, but only inside the pieces, so that
// the page around them stays as it was. Made from base.css, which stays the one place they are written.

import { home } from '../../demo/src/site/files/prompts'

const piece = ':is([class^="ui-"], [class*=" ui-"])'
/** A piece that stands on the app's own page, in no other piece. */
const outermost = ':scope:not([class^="ui-"] *, [class*=" ui-"] *)'
/** What html and body say about the page itself and not about the text in it. */
const pageOnly = /^(-webkit-text-size-adjust|text-size-adjust|scroll-padding-block|margin|background)$/

export function piecesBase(base: string): string {
  const block = (selector: string): string => new RegExp(`^${selector} \\{\\n([\\s\\S]*?)^\\}\\n`, 'm').exec(base)?.[1] ?? missing(`${selector} { ... }`)
  const from = at(base, 'h1, h2, h3, h4, p {')
  const until = at(base, '[hidden] { display: none !important; }\n') + '[hidden] { display: none !important; }\n'.length
  const text = [...declarations(block('html')), ...declarations(block('body'))].filter(([name, value]) => !pageOnly.test(name) && value !== '100%')
  return `/*
 * base.css for an app that has styles of its own: the same rules, but only inside the pieces. The page
 * around them stays as it is. Imported in place of base.css, before or after the app's own styles:
 * inside a piece the nearer rule wins (${home}patterns/adding-to-an-app-that-exists).
 */

@scope ([class^="ui-"], [class*=" ui-"]) {
  /* A selector in a scope means what lies in its outermost element; :where(:scope) is that one itself. */
  ${itself('*, *::before, *::after { box-sizing: border-box; }')}
  :where(*, :scope) { scrollbar-width: thin; }

  /* What a page has from html and body, on the outermost element of each piece. An Icon takes over the
     size and the colour of the text it stands in. No specificity: what a piece says itself wins. */
  :where(${outermost}:not(.ui-icon)) {
    font-style: normal;
    letter-spacing: normal;
    text-align: start;
${text.map(([name, value]) => `    ${name}: ${value};`).join('\n')}
  }

${itself(base.slice(from, until)).replace(/^(?=.)/gm, '  ')}
  /* What apps say for bare elements most often. In an app that is made of the pieces nobody does, so base.css
     is silent about it: "Open" in a Select would read OPEN above its own list, and a field push its unit out. */
${itself(`h1, h2, h3, h4, th, label, legend, button, input, select, textarea { text-transform: none; }
button, input, select, textarea { width: auto; letter-spacing: normal; }
label, li { margin: 0; }
`).replace(/^(?=.)/gm, '  ')}  label { font-weight: inherit; }
  label:where(${outermost}) { font-weight: var(--ui-weight-normal); }
}
${base.slice(until).replaceAll(/(:root(?:\[[^\]]+\]|:not\([^)]+\))?) \*(?=[,: ])/g, `$1 ${piece}`).replaceAll(/ scroll-behavior: auto !important;/g, '')}`
}

/**
 * The same rules for the outermost element of a piece too: a Button on the app's own page has no piece
 * around it. Not the one that inherits, which would take the app's letters over the look's.
 */
const itself = (rules: string): string => rules.replaceAll(/^(\S[^{}\n]*) \{(?! font: inherit)/gm, (_, selectors: string) =>
  `${selectors}, ${selectors.split(', ').map(selector => selector.replace(/(?=::)|$/, ':where(:scope)')).join(', ')} {`)

const declarations = (block: string): [string, string][] => [...block.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name!, value!])
const at = (base: string, words: string): number => { const index = base.indexOf(words); return index < 0 ? missing(words) : index }
function missing(words: string): never { throw new Error(`site: ui/base.css no longer has "${words}"; scripts/site/pieces-base.ts builds on it`) }
