import { describe, expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { lintDirectories, lintSource, tokenNames } from './ui-lint'

const options = { page: false, strict: false, insideUi: true }

describe('ui-lint', () => {
  test('flags hex, px and font-family inside style blocks only', () => {
    const source = `<template><div style="color: #fff">#abc 12px</div></template>\n<style scoped>\n.a { color: #ff0000; }\n.b { padding: 12px 1px; border: 1px solid var(--ui-border); }\n.c { font-family: Inter; }\n</style>`
    const rules = lintSource('x.vue', source, options).map(finding => `${finding.rule}@${finding.line}`)
    expect(rules).toEqual(['UL-001@3', 'UL-002@4', 'UL-003@5'])
  })

  test('page rules: data-page, Page and PageHeader, data-action on submit and danger buttons', () => {
    const bad = `<template>\n<div>\n<Button type="submit">Save</Button>\n<Button variant="danger" data-action="deleteX">Delete</Button>\n</div>\n</template>`
    const rules = lintSource('pages/X/X.vue', bad, { ...options, page: true }).map(finding => finding.rule)
    expect(rules).toEqual(['UL-010', 'UL-011', 'UL-012'])
    const good = `<template>\n<Page data-page="x.list">\n<PageHeader title="X" />\n<Button type="submit" data-action="saveX">Save</Button>\n</Page>\n</template>`
    expect(lintSource('pages/X/X.vue', good, { ...options, page: true })).toEqual([])
    const said = good.replace('<PageHeader title="X" />', '<!-- No PageHeader: the sentence of the large tile is the h1. -->')
    expect(lintSource('pages/X/X.vue', said, { ...options, page: true })).toEqual([])
  })

  test('a page finding names the line in the file, below a script block', () => {
    const page = `<script setup lang="ts">\nimport Page from '../../ui/Page/Page.vue'\n</script>\n\n<template>\n<Page data-page="x.edit">\n<PageHeader title="X" />\n<Button type="submit">Save</Button>\n</Page>\n</template>`
    expect(lintSource('pages/X/X.vue', page, { ...options, page: true }).map(finding => `${finding.rule}@${finding.line}`)).toEqual(['UL-012@8'])
  })

  test('a finding in a component .css file names its line in that file', () => {
    const root = mkdtempSync(join(tmpdir(), 'ui-lint-'))
    try {
      mkdirSync(join(root, 'ui', 'X'), { recursive: true })
      writeFileSync(join(root, 'ui', 'X', 'X.phone.css'), '/* X phone layout. */\n.a {\n  color: #fff;\n}\n')
      writeFileSync(join(root, 'ui', 'tokens.css'), ':root { --ui-x: #fff; }\n')
      // Only tokens.css and base.css themselves declare values, not a name that ends like one.
      writeFileSync(join(root, 'ui', 'X', 'database.css'), '.a { color: #fff; }\n')
      expect(lintDirectories(root, ['ui'], { strict: false, uiDirectory: 'ui' }).map(finding => `${finding.file}:${finding.line} ${finding.rule}`).sort()).toEqual([`${join('ui', 'X', 'X.phone.css')}:3 UL-001`, `${join('ui', 'X', 'database.css')}:1 UL-001`])
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })

  test.each([
    ['a name on a part, a header in a comment, a submit in single quotes', "<Page>\n<i data-page='orders'/>\n<!-- <PageHeader/> -->\n<Button type='submit'>Save</Button>\n</Page>", ['UL-010@1', 'UL-011@1', 'UL-012@5']],
    ['a bound variant and type', `<Page data-page="x.list">\n<PageHeader />\n<Button :variant="'danger'">Delete</Button>\n<Button :type="'submit'">Save</Button>\n</Page>`, ['UL-012@4', 'UL-012@5']],
    ['spaces around the sign, a larger-than before the name', `<Page data-page = 'orders'>\n<PageHeader />\n<Button type="submit" :disabled="n > 1" data-action="save">Save</Button>\n<Button type="submit" :data-action="act">Save</Button>\n</Page>`, []],
    ['names that say nothing', `<Page data-page="">\n<PageHeader />\n<Button type="submit" data-action=" ">Save</Button>\n<Button type="submit" :data-action="''">Save</Button>\n</Page>`, ['UL-010@1', 'UL-012@4', 'UL-012@5']],
  ])('page rules read the elements, not their spelling: %s', (_name, markup, expected) => {
    expect(lintSource('pages/X/X.vue', `<template>\n${markup}\n</template>`, { ...options, page: true }).map(finding => `${finding.rule}@${finding.line}`)).toEqual(expected)
  })

  test('page rules see past nested slot templates', () => {
    const page = `<template>\n<AppShell bare>\n<template #brand><span>Logo</span></template>\n<Page data-page="auth.login">\n<PageHeader title="Sign in" />\n<template #actions><Button type="submit">Go</Button></template>\n</Page>\n</AppShell>\n</template>`
    expect(lintSource('pages/X/X.vue', page, { ...options, page: true }).map(finding => finding.rule)).toEqual(['UL-012'])
  })

  test('strict forbids style blocks outside ui', () => {
    const source = `<template><div /></template>\n<style scoped>\n.a { gap: var(--ui-space-2); }\n</style>`
    expect(lintSource('src/pages/X/X.vue', source, { page: false, strict: true, insideUi: false }).map(finding => finding.rule)).toEqual(['UL-020'])
    expect(lintSource('src/pages/X/X.vue', source, { page: false, strict: false, insideUi: false })).toEqual([])
  })

  test('a directory that is missing or holds nothing to read is no clean one', () => {
    const root = mkdtempSync(join(tmpdir(), 'ui-lint-'))
    try {
      expect(() => lintDirectories(root, ['uii'], { strict: false, uiDirectory: 'ui' })).toThrow('uii')
      mkdirSync(join(root, 'ui'))
      writeFileSync(join(root, 'ui', 'dates.ts'), 'export {}\n')
      expect(() => lintDirectories(root, ['ui'], { strict: false, uiDirectory: 'ui' })).toThrow('ui holds no .vue or .css file')
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })

  test('a file Vue cannot read says so', () => {
    expect(lintSource('x.vue', '<template>\n<div>\n</template>', options).map(finding => finding.rule)).toEqual(['UL-000'])
  })

  test('comments are prose, not values', () => {
    expect(rules(`/* 16px on touch, #fff, rgb(0 0 0), 100vh, .a:hover { } */\n.a { gap: var(--ui-space-2); }`)).toEqual([])
  })

  test('quoted strings are prose, not values or braces', () => {
    expect(rules('.a::after { content: "16px #fff {"; }\n.b::after { content: \'}\'; }')).toEqual([])
    // Comment delimiters inside strings open no comment, so the colour between them is read.
    expect(rules('.a::before { content: "/*"; color: #fff; }\n.a::after { content: "*/"; }')).toEqual(['UL-001@3'])
  })

  test.each([
    ['UL-004 colour function', '.a { box-shadow: 0 1px 2px rgb(0 0 0 / 0.2); }', ['UL-004@3']],
    ['UL-004 oklch', '.a { color: OKLCH(70% 0.1 200); }', ['UL-004@3']],
    ['UL-004 token', '.a { box-shadow: var(--ui-shadow-md); }', []],
    ['UL-004 color-mix of tokens', '.a { background: color-mix(in srgb, var(--ui-x) 50%, var(--ui-y)); }', []],
    ['UL-001 a colour, not an id or an address', '.a { fill: url(#abc); }\n#abc { color: #ABC; }', ['UL-001@4']],
    ['UL-002 and UL-006 in capitals', '.a { width: 32PX; }\n.b { height: 100VH; }\n.c { height: 100lvh; }', ['UL-002@3', 'UL-006@4', 'UL-006@5']],
    ['UL-002 a hairline however it is written', '.a { border-width: 1.0px; margin: -2.0px; }', []],
    ['UL-002 in a query', '@media (max-width: 600px) { .a { gap: 0; } }', ['UL-002@3']],
    ['UL-005 rem', '.a { font-size: 0.875rem; }', ['UL-005@3']],
    ['UL-005 pt', '.a { font-size: 10pt; }', ['UL-005@3']],
    ['UL-005 token, em, %, inherit and the field floor', '.a { font-size: var(--ui-text-sm); }\n.b { font-size: 1.25em; }\n.c { font-size: 90%; }\n.d { font-size: inherit; }\n.e { font-size: max(var(--ui-field-text-min), 1em); }', []],
    ['UL-005 a custom property is not font-size', '.a { --x-font-size: 1rem; }', []],
    ['UL-005 a value on the next line', '.a {\n  font-size:\n    1rem;\n}', ['UL-005@4']],
    ['UL-005 a clamp() over several lines', '.a {\n  font-size: clamp(\n    var(--ui-text-sm),\n    2vw,\n    var(--ui-text-lg)\n  );\n}', ['UL-005@4']],
    ['UL-005 the font shorthand', '.a { font: 600 1rem/1.2 var(--ui-font-sans); }', ['UL-005@3']],
    ['UL-005 the font shorthand with tokens or inherit', '.a { font: inherit; }\n.b { font: var(--ui-weight-medium) var(--ui-text-sm)/1.5 var(--ui-font-sans); }', []],
    ['UL-006 vh', '.a { min-height: 100vh; }', ['UL-006@3']],
    ['UL-015 :dir()', '.a:dir(rtl) { --side: -1; }', ['UL-015@3']],
    ['UL-015 the attribute', '[dir="rtl"] .a { --side: -1; }', []],
    ['UL-006 dvh, svh and vw', '.a { min-height: 100dvh; height: 50svh; width: 90vw; }', []],
    ['UL-001, UL-002 and UL-004 in the name of a file', '.a { background: url(/logo-32px.svg) 0 / 32px, url(/a-color(1).svg); }\n.b { background: url(/x-10vh.png#fff); }', ['UL-002@3']],
    ['UL-003 a name before the token, and after it', '.a { font: 1em Arial,var(--ui-font-sans); }\n.b { font: 1em var(--ui-font-sans), Arial; }\n.c { font: 1em var(--ui-font-sans, Arial); }', ['UL-003@3', 'UL-003@4', 'UL-003@5']],
    ['UL-003 the token, also important', '.a { font: 1em var(--ui-font-sans) !important; }\n.b { font: inherit !important; }\n.c { font-family: var(--ui-font-mono) !important; }', []],
  ])('%s', (_name, css, expected) => {
    expect(rules(css)).toEqual(expected)
  })

  test.each([
    ['bare', '.a:hover { color: var(--ui-ink); }', ['UL-007@3']],
    ['guarded', '@media (hover: hover) {\n  .a:hover { color: var(--ui-ink); }\n}', []],
    ['guarded with a second feature', '@media (hover: hover) and (pointer: fine) { .a:hover { color: var(--ui-ink); } }', []],
    ['any-hover is not the guard', '@media (any-hover: hover) { .a:hover { color: var(--ui-ink); } }', ['UL-007@3']],
    ['inside a container query only', '@container (max-width: 48rem) {\n  .a { gap: 0; }\n  .a:hover { color: var(--ui-ink); }\n}', ['UL-007@5']],
    ['guarded inside a container query', '@container (max-width: 48rem) {\n  @media (hover: hover) { .a:hover { color: var(--ui-ink); } }\n}', []],
    ['container query inside the guard', '@media (hover: hover) {\n  @container (max-width: 48rem) { .a:hover { color: var(--ui-ink); } }\n}', []],
    ['a guard that closed before', '@media (hover: hover) { .a:hover { color: var(--ui-ink); } }\n.b:hover { color: var(--ui-ink); }', ['UL-007@4']],
    ['nested rule', '.a {\n  color: var(--ui-ink-2);\n  &:hover { color: var(--ui-ink); }\n}', ['UL-007@5']],
    ['a list that joins hover', '.a:focus-visible,\n.a:hover { color: var(--ui-ink); }', ['UL-007@4']],
    ['focus-visible only', '.a:focus-visible, .a[aria-pressed="true"] { color: var(--ui-ink); }', []],
    ['a negated guard', '@media not (hover: hover) { .a:hover { color: var(--ui-ink); } }', ['UL-007@3']],
    ['a comma branch without the feature', '@media (hover: hover), (pointer: coarse) { .a:hover { color: var(--ui-ink); } }', ['UL-007@3']],
    ['an or branch without the feature', '@media (hover: hover) or (pointer: coarse) { .a:hover { color: var(--ui-ink); } }', ['UL-007@3']],
    ['every comma branch holds the feature', '@media screen and (hover: hover), print and (hover: hover) { .a:hover { color: var(--ui-ink); } }', []],
    ['a quoted brace inside the guard', '@media (hover: hover) {\n  .x::after { content: "{"; }\n}\n.a:hover { color: var(--ui-ink); }', ['UL-007@6']],
    ['a quoted closing brace inside the guard', '@media (hover: hover) {\n  .x::after { content: "}"; }\n  .a:hover { color: var(--ui-ink); }\n}', []],
  ])('UL-007 %s', (_name, css, expected) => {
    expect(rules(css)).toEqual(expected)
  })

  // Every row sits inside the hover guard, so only UL-009 can speak.
  test.each([
    ['a selected tab in bold', '.a[aria-selected="true"] { font-weight: var(--ui-weight-semibold); }', ['UL-009@4']],
    ['the current row with more padding', '.a[aria-current] {\n  color: var(--ui-ink);\n  padding-inline-start: var(--ui-space-4);\n}', ['UL-009@6']],
    ['a hover margin, a focus size, an active spacing', '.a:hover { margin: 0; }\n.a:focus-within { font-size: 1em; }\n.a:active { letter-spacing: 0; }', ['UL-009@4', 'UL-009@5', 'UL-009@6']],
    ['a border that appears', '.a:focus { border: 1px solid var(--ui-focus); }\n.b:hover { border-block-end: 1px solid var(--ui-ink); }', ['UL-009@4', 'UL-009@5']],
    ['a border where colours are forced', '@media (forced-colors: active) { .a[aria-current] { border: 1px solid Highlight; } }', []],
    ['a thicker border on focus', '.a:focus-visible { border-width: 2px; }\n.b:focus { border-inline-start-width: 2px; }', ['UL-009@4', 'UL-009@5']],
    ['a hover lift', '.a[data-x]:hover { transform: translateY(-0.125rem); }', ['UL-009@4']],
    ['a hover lift by position', '.a:hover { top: -1px; }\n.b:hover { inset-block-start: 1px; }\n.c:hover { scale: 1.02; }', ['UL-009@4', 'UL-009@5', 'UL-009@6']],
    ['one comma branch', '.b,\n.a:is(.x, :hover) { translate: 0 -1px; }', ['UL-009@5']],
    ['a nested rule', '.a {\n  padding: 0;\n  &:hover { padding: 1px; }\n}', ['UL-009@6']],
    ['a container query inside the rule', '.a:hover { @container (min-width: 1rem) { padding: 1px; } }', ['UL-009@4']],
    ['the last declaration without a semicolon', '.a:hover { color: var(--ui-ink); rotate: 1deg }', ['UL-009@4']],
    ['colour, outline, shadow, border colour', '.a:hover { color: var(--ui-ink); outline-width: 2px; box-shadow: var(--ui-shadow-md); border-color: var(--ui-ink); text-decoration: underline; }', []],
    ['a part inside the hovered element', '.a:hover .arrow { transform: translateX(1px); }\n.a:hover > svg { rotate: 90deg; }\n.a:hover + .b { margin: 0; }', []],
    ['a slotted part', '.a:hover :deep(.arrow) { translate: 1px; }\n.a:hover:deep(.arrow) { translate: 1px; }', []],
    ['the state of a slotted part', '.a :deep(.b:hover) { translate: 1px; }', ['UL-009@4']],
    ['a pseudo-element of the hovered element', '.a:hover::after { transform: scaleX(1); }\n.a[aria-current]::before { margin: 0; }', []],
    ['a hovered ancestor inside :is()', ':is(.card:hover, .card:focus-visible) .arrow { translate: 1px; }\n.arrow:is(.card:hover *) { translate: 1px; }', []],
    ['not the state', '.a:not(:hover) { transform: scale(1); }\n.a:not([aria-current]) { padding: 0; }', []],
    ['a transform taken back', '.a:hover { transform: none; }', []],
    ['the other states', '.a[data-state="open"] { rotate: 90deg; }\n.a[aria-checked="true"], .a[aria-pressed="true"] { margin: 0; }\n.a[aria-expanded="true"] { padding: 0; }', []],
    ['a skip link that moves in on focus', '.a:focus { transform: translateY(0); top: 0; }', []],
    ['a hidden link that appears on focus', '.a:focus { clip-path: none; margin: 0; padding: 0; }', []],
    ['a skip link that is placed on focus', '.a:focus { position: fixed; margin: 0; padding: 1rem; }\n.b:focus-visible { position: static; padding: 0; }', []],
    ['a lift by position: relative', '.a:hover { position: relative; top: -1px; padding: 1px; }', ['UL-009@4', 'UL-009@4']],
    ['a moving press is the business of UL-017', '.a:active { translate: 0 1px; }', ['UL-017@4']],
    ['a custom property', '.a:hover { --x-padding: 0; --top: 1px; }', []],
    ['the state in the rule around it', '.a:focus-visible {\n  &.b { padding: var(--ui-space-2); }\n  .part { padding: 0; }\n}', ['UL-009@5']],
  ])('UL-009 %s', (_name, css, expected) => {
    expect(rules(`@media (hover: hover) {\n${css}\n}`)).toEqual(expected)
  })

  test.each([
    ['tokens', '.a { transition: color var(--ui-duration-fast) var(--ui-ease), opacity calc(var(--ui-duration) * 2); }', []],
    ['all', '.a { transition: all var(--ui-duration-fast); }\n.b { transition-property: color, all; }', ['UL-014@3', 'UL-014@4']],
    ['all, left out', '.a { transition: var(--ui-duration) var(--ui-ease); }\n.b { transition: color var(--ui-duration), calc(var(--ui-duration) * 2) ease-out; }', ['UL-014@3', 'UL-014@4']],
    ['a transition kept in a property', '.a { transition: var(--x-transition); }', []],
    ['a literal time', '.a { transition: color 150ms var(--ui-ease); }\n.b { transition-duration: .2s; }', ['UL-014@3', 'UL-014@4']],
    ['a literal time over several lines', '.a {\n  transition:\n    color var(--ui-duration-fast),\n    opacity 200ms;\n}', ['UL-014@4']],
    ['all with a literal time', '.a { transition: all 0.2s; }', ['UL-014@3', 'UL-014@3']],
    ['a time of which nothing says what for', '.a { transition-duration: var(--ui-duration); }', ['UL-014@3']],
    ['another time for what is named elsewhere', '.a { transition: color var(--ui-duration); }\n.a[data-slow] { transition-duration: var(--ui-duration-slow); }\n.b { transition-duration: 0s; }', []],
    ['a literal animation', '.a { animation: rise 300ms ease-out; }\n.b { animation-duration: 1s; }', ['UL-014@3', 'UL-014@4']],
    ['zero, none and the reduced-motion cut', '.a { transition: none; }\n.b { animation: cover 0s var(--ui-loading-delay) forwards; transition-duration: 0ms; }\n.c { animation-duration: 0.01ms !important; }', []],
    ['a fallback inside var()', '.a { transition: color var(--ui-duration-fast, 120ms); }', []],
    ['a delay property', '.a { transition-delay: 40ms; animation-delay: calc(var(--i) * 40ms); }', []],
    ['a loop', '.a { animation: spin 0.8s linear infinite; }\n.b { animation-duration: 1.2s; animation-iteration-count: infinite; }', []],
    ['a loop whose time stands on its own', '.a { animation: spin linear infinite; animation-duration: 1.2s; }', []],
    ['a slower loop in another rule', '.a { animation: spin 0.8s linear infinite; }\n.a[data-size="lg"] { animation-duration: 2s; }', []],
    ['an entrance beside a loop elsewhere', '.a { animation: spin 0.8s linear infinite; }\n.b { animation: rise; animation-duration: 2s; }', ['UL-014@4']],
    ['a loop beside a literal entrance', '.a { animation: wait 200ms, spin 0.8s linear infinite; }', ['UL-014@3']],
    ['a curve and a width', '.a { transition: width var(--ui-duration) var(--ui-ease); }', []],
    ['names that contain all or a digit', '.a { animation: fall-2s var(--ui-duration); }\n.b { transition: --x-all var(--ui-duration); --x-transition: all 1s; }', []],
    ['one that ends beside one that does not', '.a { animation-name: spin, rise; animation-duration: 1s, 2s; animation-iteration-count: infinite, 1; }', ['UL-014@3']],
    ['each its own', '.a { animation: spin 1s infinite, rise 2s; }\n.b { animation-name: spin, pulse; animation-duration: 1s; animation-iteration-count: infinite; }\n.c { animation-name: spin, rise; animation-duration: 1s; animation-iteration-count: infinite, 1; }', ['UL-014@3', 'UL-014@5']],
    ['one that ends only in a query', '.a { animation: spin 1s infinite; @media (prefers-reduced-motion: reduce) { animation-iteration-count: 1; } }', []],
  ])('UL-014 %s', (_name, css, expected) => {
    expect(rules(css)).toEqual(expected)
  })

  test.each([
    ['UL-003 a font token', '.a { font-family: var(--ui-font-figures); }\n.b { font-family: inherit }', []],
    ['UL-003 a font token with another behind it', '.a { font-family: var(--ui-font-diff, var(--ui-font-sans)); }\n.b { font-family: var(--ui-font-diff, Georgia); }', ['UL-003@4']],
    ['UL-003 a face by name', '.a { font-family: Inter, var(--ui-font-sans); }\n.b { font-family: var(--x); }', ['UL-003@3', 'UL-003@4']],
    ['UL-003 a face by name in the shorthand', '.a { font: var(--ui-text-sm) Inter; }\n.b { font: inherit; }\n.c { font: 600 var(--ui-text-sm)/1.2 var(--ui-font-sans); }', ['UL-003@3']],
    ['UL-003 a value on the next line', '.a {\n  font-family:\n    var(--ui-font-sans);\n}', []],
    ['UL-016 a nested way in', '.a {\n  translate: none;\n  @starting-style { translate: 0 1rem }\n}', ['UL-016@5']],
    ['UL-016 the second axis', '.x-enter-from { transform: translate(var(--ui-travel), 1rem); }\n.y-enter-from { transform: translate(var(--ui-travel), 0) scale(1.0, var(--ui-scale-in)); }\n.z-enter-from { transform: scale(11); }', ['UL-016@3', 'UL-016@5']],
    ['UL-017 its own size, however it is written', '.a:active { scale: 1.0; }\n.b:active { transform: scale(1.0) translate(0.0px); }\n.c:active { transform: scale(11); }', ['UL-017@5']],
    ['UL-007, UL-009 a guard inside the rule', '.a:hover {\n  @media (hover: hover) { color: var(--ui-ink); }\n}\n.b:focus-visible {\n  @media (forced-colors: active) { border: 2px solid; }\n}\n.c:hover {\n  @media (hover: hover) { color: var(--ui-ink); }\n  .d { color: var(--ui-ink); }\n}', ['UL-007@9']],
    ['UL-016 an entrance in one list with a loop', '.b { animation: enter var(--ui-duration), spin 1s infinite }\n@keyframes enter { from { transform: translateY(1rem) } }\n@keyframes spin { to { rotate: 1turn } }', ['UL-016@4']],
    ['UL-016 a loop whose count stands on its own', '.b { animation-name: spin; animation-iteration-count: infinite }\n@keyframes spin { to { rotate: 1turn } }', []],
    ['UL-016 out of nothing', '.x-enter-from { scale: 0; }', ['UL-016@3']],
    ['UL-016 a literal way in', '@starting-style { .a { opacity: 0; translate: 0 var(--ui-space-2); } }\n.x-enter-from { transform: translateY(-1rem); }\n.x-leave-to { scale: 0.9; }', ['UL-016@3', 'UL-016@4', 'UL-016@5']],
    ['UL-016 a literal keyframe', '.a { animation: rise var(--ui-duration); }\n@keyframes rise {\n  from { transform: translateY(1rem); }\n}', ['UL-016@5']],
    ['UL-016 the amplitude', '@starting-style { .a { translate: 0 var(--ui-travel); scale: var(--ui-scale-in); } }\n.x-enter-from { transform: translateX(calc(-1 * var(--ui-travel-lg))); }\n@keyframes in { from { translate: calc(var(--ui-moves) * 100%) 0; } }', []],
    ['UL-016 a loop, a resting place, a place in the page', '.a { animation: spin 0.8s linear infinite; }\n@keyframes spin { to { transform: rotate(360deg); } }\n.x-enter-from { translate: 0 0; scale: 1; transform: none; }\n.b { translate: 0 1rem; }', []],
    ['UL-017 a press that shrinks', '.a:active { scale: 0.97; }\n.b:is(.c, :active) { transform: translateY(1px); }', ['UL-017@3', 'UL-017@4']],
    ['UL-017 a press that is gone', '.a:active { scale: 0 }', ['UL-017@3']],
    ['UL-017 a press that is where it was', '.a:active { transform: translateY(0) scale(1); translate: 0 0; rotate: 0deg; scale: 1; }', []],
    ['UL-017 a part inside, or nothing', '.a:active > .label { translate: 0 1px; }\n.a:active { transform: none; background: var(--ui-surface-3); }', []],
    ['UL-018 tracked capitals', '.a { text-transform: uppercase; letter-spacing: 0.04em; }\n.b { letter-spacing: 1px; }', ['UL-018@3', 'UL-018@3', 'UL-018@4']],
    ['UL-018 worked out', '.a { letter-spacing: calc(0.1em); }\n.b { letter-spacing: calc(var(--x) - 1ch); }\n.c { letter-spacing: calc(-1 * 0.02em); }', ['UL-018@3']],
    ['UL-018 what stays', '.a { text-transform: none; letter-spacing: normal; }\n.b { letter-spacing: 0; text-transform: capitalize; }\n.c { letter-spacing: -0.01em; }\n.d { letter-spacing: var(--ui-tracking-display); }', []],
    ['UL-019 a stripe', '.a { border-inline-start: 2px solid var(--ui-accent); }\n.b { border-left: 0.25rem solid currentColor; }\n.c {\n  border-inline-start-width: 2px;\n  border-inline-start-color: var(--ui-danger);\n}\n.d { box-shadow: inset 2px 0 0 var(--ui-info); }', ['UL-019@3', 'UL-019@4', 'UL-019@6', 'UL-019@9']],
    ['UL-019 a stripe in the colour of the text', '.a {\n  border-left-style: solid;\n  border-left-width: 2px;\n  color: var(--ui-danger);\n}', ['UL-019@5']],
    ['UL-019 a stripe as one of four widths', '.a { border-style: solid; border-width: 0 0 0 2px; border-color: var(--ui-danger); }\n.b { border: solid var(--ui-danger); border-width: 2px; }\n.c { border-style: solid; border-width: 0 0 2px; }\n.d { border-style: solid; border-width: 0 2px; border-color: var(--ui-divider); }', ['UL-019@3']],
    ['UL-019 a line', '.a { border-inline-start: 2px solid var(--ui-divider); }\n.b { border-left: var(--ui-border-width) solid var(--ui-accent); }\n.c { border-right: 1px solid var(--ui-danger); }\n.d { border: 2px solid var(--ui-accent); border-inline-end-width: 2px; }\n.e { box-shadow: inset 0 -2px 0 var(--ui-accent), inset 0 0 0 2px var(--ui-focus); }\n.f { border-inline-start: 2px solid var(--ui-border-strong); }', []],
    ['UL-021 glass and gradient text', '.a { backdrop-filter: blur(2px); }\n.b { background-clip: text; }\n.c { -webkit-background-clip: text; }', ['UL-021@3', 'UL-021@4', 'UL-021@5']],
    ['UL-021 what stays', '.a { backdrop-filter: none; background-clip: padding-box; }\n.b { background: var(--ui-text-selection); }', []],
    ['UL-022 a literal curve', '.a { transition: width var(--ui-duration) cubic-bezier(0.2, 0, 0, 1); }\n.b { animation-timing-function: linear(0, 0.5 20%, 1); }\n.c { animation: spin 0.8s linear infinite; background: linear-gradient(var(--ui-x), var(--ui-y)); }', ['UL-022@3', 'UL-022@4']],
    ['UL-024 a last part that names nothing below :has()', '.a:has(> .b) > * { color: inherit; }\n.a:has(.b) > :not(.c) { color: inherit; }\n.a:has(.b) .c :is(:first-child, .d) { color: inherit; }\n.a:has(.b) ::before { content: none; }', ['UL-024@3', 'UL-024@4', 'UL-024@5', 'UL-024@6']],
    ['UL-024 in rules that stand in rules', '.a:has(.b) {\n  color: inherit;\n  > * { margin: 0; }\n  @media (width < 40rem) { & > :not(.c) { margin: 0; } }\n  .d { margin: 0; }\n}\n.e { &:has(.b) > * { margin: 0; } }', ['UL-024@5', 'UL-024@6', 'UL-024@9']],
    ['UL-024 through :deep()', '.a:has(.b) :deep(*) { margin: 0; }\n.a:has(.b) :deep(.c) { margin: 0; }', ['UL-024@3']],
    ['UL-024 what is named, turned round, beside it or on paper', '.a:has(.b) > .c { margin: 0; }\n.a:has(.b) > [data-c], .a:has(.b) > td { margin: 0; }\n.a:has(.b) > :is(.c, dt, [data-c]) { margin: 0; }\n.a > :not(.c):has(~ .b) { margin: 0; }\n.a:has(.b)::before { content: none; }\n.a:has(.b) + *, .a:has(.b) ~ * { margin: 0; }\n@media print { .a:has(.b) > * { margin: 0; } }', []],
    ['UL-016 a turn beside a way that stops', '.x-enter-from { transform: translateX(var(--ui-travel)) rotate(90deg); }\n.y-enter-from { transform: translate(0, var(--ui-travel)) scale(var(--ui-scale-in)) rotate(0deg); }\n.z-enter-from { translate: 1rem var(--ui-travel); }', ['UL-016@3', 'UL-016@5']],
    ['UL-016 a keyframe that ends beside one that does not', '.a { animation-name: spin, rise; animation-iteration-count: infinite, 1; }\n@keyframes spin { to { rotate: 1turn; } }\n@keyframes rise { from { translate: 0 1rem; } }', ['UL-016@5']],
    ['UL-017 the press in the rule around it', '.a:active {\n  &.b { scale: 0.95; }\n  & .part { scale: 0.95; }\n}\n.b { &:active { translate: 0 1px; } }', ['UL-017@4', 'UL-017@7']],
  ])('%s', (_name, css, expected) => {
    expect(rules(css)).toEqual(expected)
  })

  test.each([
    ['icon only, no label', '<Button variant="ghost">\n  <template #icon><Icon name="x" /></template>\n</Button>', ['UL-013@2']],
    ['icon only, with a condition before the slot', '<Button>\n  <template v-if="open" #icon><Icon name="x" /></template>\n</Button>', ['UL-013@2']],
    ['icon only, aria-label only', '<Button aria-label="Close"><template #icon><Icon name="x" /></template></Button>', ['UL-013@2']],
    ['icon only, label', '<Button label="Close"><template #icon><Icon name="x" /></template></Button>', []],
    ['icon only, bound label', `<Button :label="t('ui.close')"><template #icon><Icon name="x" /></template></Button>`, []],
    ['icon and text', '<Button><template #icon><Icon name="plus" /></template>Add</Button>', []],
    ['text only', '<Button type="submit">Save</Button>', []],
    ['a self-closing Button before an icon-only one', '<Button label="A" />\n<Button size="sm"><template #icon><Icon name="x" /></template></Button>', ['UL-013@3']],
    ['a comment beside the icon', '<Button>\n  <!-- close the panel -->\n  <template #icon><Icon name="x" /></template>\n</Button>', ['UL-013@2']],
    ['a commented-out Button', '<!-- <Button><template #icon><Icon name="x" /></template></Button> -->\n<Button>Save</Button>', []],
    ['a nested template in the icon slot', '<Button>\n  <template #icon>\n    <template v-if="busy"><Icon name="loader-circle" /></template>\n    <Icon v-else name="x" />\n  </template>\n</Button>', ['UL-013@2']],
    ['a nested template in the icon slot, label', '<Button label="Close">\n  <template #icon>\n    <template v-if="busy"><Icon name="loader-circle" /></template>\n    <Icon v-else name="x" />\n  </template>\n</Button>', []],
    ['v-slot:icon', '<Button><template v-slot:icon><Icon name="x" /></template></Button>', ['UL-013@2']],
    ['an icon as the content', '<Button><Icon name="x" /></Button>\n<Button><span class="sign"><Icon name="x" /></span></Button>', ['UL-013@2', 'UL-013@3']],
    ['an icon that says something, beside words, or a picture', '<Button><Icon name="x" label="Close" /></Button>\n<Button><Icon name="x" /> <span>{{ word }}</span></Button>\n<Button><Icon name="x" /><b v-text="word" /></Button>\n<Button><Icon name="x" /><slot /></Button>', []],
    ['a label of its own name, and one bound to none', '<Button :label><template #icon><Icon name="x" /></template></Button>\n<Button :label="undefined"><template #icon><Icon name="x" /></template></Button>', ['UL-013@3']],
    ['label inside another attribute', '<Button title="x label=y"><template #icon><Icon name="x" /></template></Button>', ['UL-013@2']],
    ['a spaced bound label', '<Button :label = "t(\'ui.close\')"><template #icon><Icon name="x" /></template></Button>', []],
    ['a label that says nothing', `<Button label="">\n<template #icon><Icon name="x" /></template></Button>\n<Button :label="''"><template #icon><Icon name="x" /></template></Button>`, ['UL-013@2', 'UL-013@4']],
  ])('UL-013 %s', (_name, markup, expected) => {
    const source = `<template>\n${markup}\n</template>`
    expect(lintSource('ui/X/X.demo.vue', source, options).map(finding => `${finding.rule}@${finding.line}`)).toEqual(expected)
  })

  test('UL-013 in a template on one line', () => {
    expect(lintSource('ui/X/X.vue', '<template><Button><template #icon><Icon name="x" /></template></Button></template>', options).map(finding => `${finding.rule}@${finding.line}`)).toEqual(['UL-013@1'])
  })

  test.each([
    ['radios', '<Field label="Plan">\n  <RadioGroup :options="plans" />\n</Field>', ['UL-023@2']],
    ['segments', '<Field :label="t(\'a > b\')" hint="group"><SegmentedControl :options="views" /></Field>', ['UL-023@2']],
    ['two boxes', '<Field label="Tell me by"><Checkbox label="Email" /><Checkbox label="Text message" /></Field>', ['UL-023@2']],
    ['boxes of a list', '<Field label="Tell me by"><Checkbox v-for="way in ways" :key="way" :label="way" /></Field>\n<Field label="Tell me by"><p v-for="way in ways" :key="way"><Checkbox :label="way" /></p></Field>', ['UL-023@2', 'UL-023@3']],
    ['one box or the other', '<Field label="Terms"><Checkbox v-if="short" label="Yes" /><Checkbox v-else label="I have read them" /></Field>', []],
    ['a group that is bound to none', '<Field label="Plan" :group="false"><RadioGroup :options="plans" /></Field>\n<Field label="Plan" :group><RadioGroup :options="plans" /></Field>', ['UL-023@2']],
    ['with group', '<Field label="Plan" group><RadioGroup :options="plans" /></Field>\n<Field label="Rights" :group="true"><CheckboxGroup /></Field>', []],
    ['one control each', '<Field label="Name"><Input /></Field>\n<Field label="Terms"><Checkbox label="Read" /></Field>\n<RadioGroup :options="plans" />', []],
  ])('UL-023 %s', (_name, markup, expected) => {
    expect(lintSource('ui/X/X.demo.vue', `<template>\n${markup}\n</template>`, options).map(finding => `${finding.rule}@${finding.line}`)).toEqual(expected)
  })

  test.each([
    ['declared', '.a { color: var(--ui-ink); }', []],
    ['unknown', '.a { color: var(--ui-inkk); }', ['UL-008@3']],
    ['unknown inside a function, over two lines', '.a {\n  width: calc(1rem + var(\n    --ui-gone\n  ));\n}', ['UL-008@4']],
    ['unknown with a fallback', '.a { color: var(--ui-gone, var(--ui-ink)); }', []],
    ['unknown as the fallback of another', '.a { color: var(--ui-gone, var(--ui-gone-too)); }', ['UL-008@3']],
    ['a name of the piece itself', '.a { color: var(--local); }', []],
    ['in a comment', '/* var(--ui-gone) */\n.a { color: var(--ui-ink); }', []],
  ])('UL-008 %s', (_name, css, expected) => {
    expect(rules(css, new Set(['--ui-ink']))).toEqual(expected)
    expect(rules(css)).toEqual([])
  })

  test('UL-008 reads a style binding and skips a name built at run time and a commented-out element', () => {
    const source = '<template>\n<!-- <i style="color: var(--ui-gone)" /> -->\n<b :style="{ color: \'var(--ui-gone)\' }" />\n<i :style="{ color: `var(--ui-${tone})` }" />\n</template>'
    expect(lintSource('x.vue', source, { ...options, known: new Set() }).map(finding => `${finding.rule}@${finding.line}`)).toEqual(['UL-008@3'])
  })

  test('tokenNames: declarations, @property and quoted names, not comments or reads', () => {
    expect(tokenNames(`/* --ui-a: 1 */ .x { --ui-b: 1; color: var(--ui-c); }\n@property --ui-d { }`)).toEqual(['--ui-b', '--ui-d'])
    expect(tokenNames(`const files = 'ui/**/*.vue' // '--ui-a'\nel.style.setProperty('--ui-b', x)\nconst url = 'https://x.y'; const names = ["--ui-c", \`--ui-d\`] /* */`)).toEqual(['--ui-b', '--ui-c', '--ui-d'])
    expect(tokenNames(`<i :style="{ '--ui-e': size }" style="--ui-f: 1" /><!-- '--ui-g' -->`)).toEqual(['--ui-e', '--ui-f'])
  })

  test('UL-008 over directories: names from a preset, a component and a module count; without tokens.css it is off', () => {
    const root = mkdtempSync(join(tmpdir(), 'ui-lint-'))
    const lint = () => lintDirectories(root, ['ui'], { strict: false, uiDirectory: 'ui' }).map(finding => `${finding.file}:${finding.line} ${finding.rule}`).sort()
    try {
      mkdirSync(join(root, 'ui', 'X'), { recursive: true })
      mkdirSync(join(root, 'ui', 'presets'))
      writeFileSync(join(root, 'ui', 'X', 'X.vue'), '<template><div /></template>\n<style scoped>\n.a { color: var(--ui-ink); gap: var(--ui-preset); width: var(--ui-own); height: var(--ui-set); --ui-own: 0; }\n.b { color: var(--ui-gone); }\n</style>\n')
      writeFileSync(join(root, 'ui', 'X', 'x.ts'), "export const name = '--ui-set'\n")
      writeFileSync(join(root, 'ui', 'presets', 'paper.css'), ':root { --ui-preset: 0; }\n')
      writeFileSync(join(root, 'ui', 'base.css'), 'body {\n  color: var(--ui-gone);\n}\n')
      expect(lint()).toEqual([])
      writeFileSync(join(root, 'ui', 'tokens.css'), ':root { --ui-ink: #000; }\n')
      expect(lint()).toEqual([`${join('ui', 'X', 'X.vue')}:4 UL-008`, `${join('ui', 'base.css')}:2 UL-008`])
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })

  test('the applications and the site keep the same rules, for people take from there, too; a drawn paper has the faces and colours of who sent it', () => {
    const drawn = /\/(papers|sheets|drawings)\//
    const found = lintDirectories(join(import.meta.dir, '..'), ['ui', 'demo/src'], { strict: false, uiDirectory: 'ui' }).filter(({ file }) => !drawn.test(file))
    expect(found.map(({ file, line, rule }) => `${file}:${line} ${rule}`)).toEqual([])
  })

  test('a page of a project is known by its name, by the recipe it was copied from, or by its route', () => {
    const root = mkdtempSync(join(tmpdir(), 'ui-lint-'))
    const bare = '<template><div /></template>\n'
    try {
      for (const folder of ['Home', 'Invoices']) mkdirSync(join(root, 'src/pages', folder), { recursive: true })
      writeFileSync(join(root, 'src/router.ts'), "export const routes = [{ path: '/overdue', component: () => import('./pages/Invoices/Overdue.vue') }]\n")
      writeFileSync(join(root, 'src/pages/Home/Home.vue'), bare)
      writeFileSync(join(root, 'src/pages/Invoices/ListPage.vue'), `<!-- govengers/ui ListPage @ abc -->\n${bare}`)
      writeFileSync(join(root, 'src/pages/Invoices/NewInvoice.vue'), `<!-- govengers/ui ListPage @ abc -->\n${bare}`)
      writeFileSync(join(root, 'src/pages/Invoices/Overdue.vue'), bare)
      writeFileSync(join(root, 'src/pages/Invoices/Reminder.vue'), bare)
      const found = lintDirectories(root, ['src/pages'], { strict: false, uiDirectory: 'src/ui' }).filter(({ rule }) => rule === 'UL-010').map(({ file }) => file.split('/').at(-1)!)
      expect(found.sort()).toEqual(['Home.vue', 'ListPage.vue', 'Overdue.vue'])
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
})

/** Rules found in a style block whose first rule sits on line 3. */
function rules(css: string, known?: ReadonlySet<string>): string[] {
  return lintSource('x.vue', `<template><div /></template>\n<style scoped>\n${css}\n</style>`, { ...options, known }).map(finding => `${finding.rule}@${finding.line}`)
}
