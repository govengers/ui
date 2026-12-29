import { describe, expect, test } from 'bun:test'
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { conditional, contrast, measure, measureTokens, missing, readTokens, required, resolve, undeclaredPairs, withoutSupports } from './contrast'
import { distance, toHex } from './brand/oklch'

describe('contrast', () => {
  test('black on white is 21, white on white is 1', () => {
    expect(contrast([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 0)
    expect(contrast([255, 255, 255], [255, 255, 255])).toBe(1)
  })

  test('resolves var() through light-dark() per scheme', () => {
    const tokens = readTokens(`
      :root {
        --ui-gray-0: #ffffff;
        --ui-gray-900: #111111;
        --ui-bg: light-dark(var(--ui-gray-0), var(--ui-gray-900));
      }
    `)
    expect(resolve(tokens, '--ui-bg', 'light')).toEqual([255, 255, 255])
    expect(resolve(tokens, '--ui-bg', 'dark')).toEqual([17, 17, 17])
  })

  test('a later declaration wins, as in the cascade', () => {
    const tokens = readTokens(':root { --ui-bg: #000000; } :root { --ui-bg: #ffffff; }')
    expect(resolve(tokens, '--ui-bg', 'light')).toEqual([255, 255, 255])
  })

  test('the last one of a block counts without its semicolon', () => {
    expect([...readTokens(':root { --ui-link: #111111; --ui-link: var(--ui-bg) }')]).toEqual([['--ui-link', 'var(--ui-bg)']])
  })

  test('lays a mix with transparent on what is under it, and refuses it without', () => {
    const tokens = readTokens(':root { --ui-ink: light-dark(#000000, #ffffff); --ui-track: color-mix(in srgb, var(--ui-ink) 20%, transparent); --ui-shine: color-mix(in srgb, var(--ui-track) 50%, transparent); }')
    expect(resolve(tokens, '--ui-track', 'light', [255, 255, 255])).toEqual([204, 204, 204])
    expect(resolve(tokens, '--ui-track', 'dark', [0, 0, 0])).toEqual([51, 51, 51])
    expect(resolve(tokens, '--ui-shine', 'light', [255, 255, 255]).map(Math.round)).toEqual([230, 230, 230])
    expect(() => resolve(tokens, '--ui-track', 'light')).toThrow('translucent')
  })

  test('in a project it is the one look that main.ts loads, with what the project sets after it', () => {
    const src = mkdtempSync(join(tmpdir(), 'ui-contrast-'))
    try {
      cpSync(join(import.meta.dir, '..', 'ui', 'tokens.css'), join(src, 'ui', 'tokens.css'))
      mkdirSync(join(src, 'ui', 'presets'))
      cpSync(join(import.meta.dir, '..', 'ui', 'presets', 'slate.css'), join(src, 'ui', 'presets', 'slate.css'))
      writeFileSync(join(src, 'ui', 'presets', 'own.css'), ':root { --ui-accent: #ffe94d; }')
      const failing = (presets: readonly string[], beside = ''): string[] => {
        writeFileSync(join(src, 'main.ts'), `import './ui/tokens.css'\n${presets.map(name => `import './ui/presets/${name}.css'\n`).join('')}${beside && `import './${beside}.css'\n`}`)
        const results = measure(src)
        expect(new Set(results.map(({ preset }) => preset))).toEqual(new Set([[...presets, ...beside ? [basename(beside)] : []].join('+')]))
        return results.filter(({ ok }) => !ok).map(({ fg }) => fg)
      }
      expect(failing(['slate'])).toEqual([])
      expect(failing(['slate', 'own'])).toContain('--ui-on-accent')
      // In a file of its own beside the look, as the page of a look tells it; what an application sets on one box is no colour of the page.
      writeFileSync(join(src, 'ui', 'brand.css'), '/* ours */\n:root { --ui-accent: #ffe94d; }\n.promo { --ui-ink: #ffffff; }')
      expect(failing(['slate'], 'ui/brand')).toContain('--ui-on-accent')
      expect(failing(['slate'], 'ui/brand')).not.toContain('--ui-ink')
    } finally { rmSync(src, { recursive: true, force: true }) }
  })

  test('without @supports: what a browser reads that fulfils none, for the colours that stand before it', () => {
    expect(withoutSupports('a { b: c }\n@supports (d: e(f)) {\n  :root { --ui-g: h; }\n}\ni { j: k }').replace(/\s+/g, ' ')).toBe('a { b: c } i { j: k }')
  })

  test('a preset without its own states, chart colours or raised ground fails', () => {
    expect(missing(':root { --ui-bg: #ffffff; }')).toEqual([...required])
    expect(missing(`:root { ${required.map(name => `${name}: #000000;`).join(' ')} }`)).toEqual([])
  })

  test('a declaration in a comment is none, and a preset says everything on :root, where it is measured', async () => {
    expect(readTokens(':root { --ui-bg: #000000; /* --ui-bg: #ffffff; */ }').get('--ui-bg')).toBe('#000000')
    expect(conditional(':root { --ui-bg: #ffffff; }\n:root[data-density="compact"] { --ui-row-py: 2rem; }\n@media (pointer: coarse) { :root { --ui-ink: #ffffff } }')).toEqual(['--ui-row-py under :root[data-density="compact"]', '--ui-ink under @media (pointer: coarse) :root'])
  })

  test('the number on the chosen tab, and the words of a box that sets its own theme on its own ground', async () => {
    const css = `${await Bun.file(`${import.meta.dir}/../ui/tokens.css`).text()}\n${await Bun.file(`${import.meta.dir}/../ui/presets/signal.css`).text()}`
    const low = (own: string) => measureTokens(readTokens(`${css}\n:root { ${own} }`)).filter(result => !result.ok).map(({ fg, bg, scheme }) => `${fg} on ${bg} ${scheme}`)
    expect(low('--ui-on-tab-count: var(--ui-tab-ground);')).toContain('--ui-on-tab-count on --ui-tab-ground light')
    // By day the banner of this look is as dark as by night: its ground is the one of its own theme.
    expect(low('--ui-chrome: light-dark(#ffffff, #101010);').filter(pair => pair.includes('--ui-banner-ground'))).toEqual([])
    expect(low('--ui-chrome: light-dark(#101010, #ffffff);')).toContain('--ui-ink on --ui-banner-ground light')
  })

  test('a hue taken from another colour is measured as it is painted', () => {
    const tokens = readTokens(':root { --ui-danger: #c81e1e; --ui-bg: oklch(from var(--ui-danger) 0.66 0.2 h); --ui-ink: oklch(from var(--ui-danger) 0.82 0.16 calc(h + 12)); }')
    // What Chromium draws; the second lies outside sRGB and loses the red it has too much.
    expect(['--ui-bg', '--ui-ink'].map(name => toHex(resolve(tokens, name, 'light')))).toEqual(['#f45248', '#ff9d71'])
  })

  test('chosen is quiet: a loud ground breaks the upper limit of its pair', async () => {
    const tokens = readTokens(await Bun.file(`${import.meta.dir}/../ui/tokens.css`).text() + ':root { --ui-selected: light-dark(#93c5fd, #1e3a8a); }')
    expect(measureTokens(tokens).filter(result => !result.ok).map(({ fg, bg, scheme }) => [fg, bg, scheme])).toContainEqual(['--ui-selected', '--ui-surface', 'light'])
  })

  test('a chosen row and a hovered one, a bar that counts and the others are told apart in every preset', async () => {
    const tokensCss = await Bun.file(`${import.meta.dir}/../ui/tokens.css`).text()
    for (const preset of [...new Bun.Glob('*.css').scanSync(`${import.meta.dir}/../ui/presets`)].sort()) {
      const tokens = readTokens(tokensCss + '\n' + await Bun.file(`${import.meta.dir}/../ui/presets/${preset}`).text())
      for (const scheme of ['light', 'dark'] as const) {
        const apart = distance(toHex(resolve(tokens, '--ui-selected', scheme)), toHex(resolve(tokens, '--ui-surface-2', scheme)))
        expect([preset, scheme, apart >= 0.03]).toEqual([preset, scheme, true])
        // The one that is open in a list that lies on the page itself.
        const onPage = distance(toHex(resolve(tokens, '--ui-selected-page', scheme)), toHex(resolve(tokens, '--ui-bg', scheme)))
        expect([preset, scheme, onPage >= 0.035]).toEqual([preset, scheme, true])
        // The one bar that counts beside the grey of the others.
        const counts = distance(toHex(resolve(tokens, '--ui-chart', scheme)), toHex(resolve(tokens, '--ui-chart-quiet', scheme)))
        expect([preset, scheme, counts >= 0.1]).toEqual([preset, scheme, true])
      }
    }
  })

  // Machado, Oliveira and Fernandes 2009, severity 1, in linear light. Neighbours stand beside each
  // other in a stack; 1 to 3 and 4 to 6 cross as lines (Chart dashes the second half, D115).
  test('the chart colours of every preset stay apart for red-green blind eyes', async () => {
    const linear = (v: number) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4 }
    const encoded = (v: number) => 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.min(Math.max(v, 0), 1) ** (1 / 2.4) - 0.055)
    const eyes = [[[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]], [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]]]
    const seen = (rgb: number[], eye: number[][]) => toHex(eye.map(row => encoded(row.reduce((sum, weight, index) => sum + weight * linear(rgb[index]!), 0))))
    const tokensCss = await Bun.file(`${import.meta.dir}/../ui/tokens.css`).text()
    for (const preset of [...new Bun.Glob('*.css').scanSync(`${import.meta.dir}/../ui/presets`)].sort()) {
      const tokens = readTokens(tokensCss + '\n' + await Bun.file(`${import.meta.dir}/../ui/presets/${preset}`).text())
      for (const scheme of ['light', 'dark'] as const) for (const [a, b] of [[1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [1, 3], [4, 6]]) {
        const [x, y] = [resolve(tokens, `--ui-chart-${a}`, scheme), resolve(tokens, `--ui-chart-${b}`, scheme)]
        const apart = Math.min(distance(toHex(x), toHex(y)), ...eyes.map(eye => distance(seen(x, eye), seen(y, eye))))
        expect([preset, scheme, a, b, apart >= 0.1]).toEqual([preset, scheme, a, b, true])
      }
    }
  })

  test('refuses what it cannot measure', () => {
    const tokens = readTokens(':root { --ui-scrim: rgb(0 0 0 / 0.5); }')
    expect(() => resolve(tokens, '--ui-scrim', 'light')).toThrow('cannot measure')
    expect(() => resolve(tokens, '--ui-nope', 'light')).toThrow('not declared')
  })

  test('mixes two colours channel by channel in srgb, per scheme', () => {
    const tokens = readTokens(`
      :root {
        --ui-a: light-dark(#ff0000, #0000ff);
        --ui-b: #ffffff;
        --ui-pressed: color-mix(in srgb, var(--ui-a) 75%, var(--ui-b));
        --ui-second: color-mix(in srgb, #000000, #ffffff 25%);
        --ui-half: color-mix(in srgb, #000000, #ffffff);
        --ui-scaled: color-mix(in srgb, #000000 60%, #ffffff 60%);
        --ui-thin: color-mix(in srgb, #000000 40%, #ffffff 40%);
        --ui-oklch: color-mix(in oklch, #000000 50%, #ffffff);
        --ui-over: color-mix(in srgb, #000000 101%, #ffffff);
        --ui-over-second: color-mix(in srgb, #000000, #ffffff 130%);
      }
    `)
    expect(resolve(tokens, '--ui-pressed', 'light')).toEqual([255, 63.75, 63.75])
    expect(resolve(tokens, '--ui-pressed', 'dark')).toEqual([63.75, 63.75, 255])
    expect(resolve(tokens, '--ui-second', 'light')).toEqual([63.75, 63.75, 63.75])
    expect(resolve(tokens, '--ui-half', 'light')).toEqual([127.5, 127.5, 127.5])
    expect(resolve(tokens, '--ui-scaled', 'light')).toEqual([127.5, 127.5, 127.5])
    expect(() => resolve(tokens, '--ui-thin', 'light')).toThrow('translucent')
    expect(() => resolve(tokens, '--ui-oklch', 'light')).toThrow('cannot measure')
    expect(() => resolve(tokens, '--ui-over', 'light')).toThrow('over 100%')
    expect(() => resolve(tokens, '--ui-over-second', 'light')).toThrow('over 100%')
  })

  test('Button paints the pressed grounds the pairs measure, from the first frame (D104)', async () => {
    const button = await Bun.file(`${import.meta.dir}/../ui/Button/Button.vue`).text()
    const pressed = (variants: string) => new RegExp(`\\.ui-button${variants}:active:not\\(:disabled, \\[aria-disabled\\]\\) \\{ ([^}]*) \\}`).exec(button)?.[1]
    expect(pressed('')).toBe('transition: none;')
    expect(pressed('\\[data-variant="primary"\\]')).toBe('background: var(--ui-primary-active);')
    expect(pressed(':is\\(\\[data-variant="secondary"\\], \\[data-variant="ghost"\\]\\)')).toBe('background: var(--ui-button-press); color: var(--_touched, var(--ui-ink));')
    expect(pressed('\\[data-variant="danger"\\]')).toBe('background: var(--ui-danger-fill-active);')
  })

  test('the pressed rules win over hover by order and hold on touch screens (D104)', async () => {
    const button = await Bun.file(`${import.meta.dir}/../ui/Button/Button.vue`).text()
    // Every @media block with its body, braces counted.
    const blocks: { start: number; end: number }[] = []
    for (const match of button.matchAll(/@media[^{]*\{/g)) {
      let depth = 1
      let index = match.index + match[0].length
      while (depth > 0) depth += button[index] === '{' ? 1 : button[index] === '}' ? -1 : 0, index += 1
      blocks.push({ start: match.index, end: index })
    }
    const hover = blocks.find(block => button.slice(block.start, block.end).startsWith('@media (hover: hover)'))!
    const firstPressed = button.indexOf(':active:not(')
    expect(firstPressed).toBeGreaterThan(hover.end)
    expect(blocks.filter(block => button.slice(block.start, block.end).includes(':active'))).toEqual([])
  })

  test('a press is a step past hover in every preset and theme (D104)', async () => {
    const tokensCss = await Bun.file(`${import.meta.dir}/../ui/tokens.css`).text()
    const presets = [...new Bun.Glob('*.css').scanSync(`${import.meta.dir}/../ui/presets`)].sort()
    expect(presets.length).toBeGreaterThan(0)
    for (const preset of presets) {
      const tokens = readTokens(tokensCss + '\n' + await Bun.file(`${import.meta.dir}/../ui/presets/${preset}`).text())
      for (const scheme of ['light', 'dark'] as const) {
        for (const [pressed, hover] of [['--ui-accent-active', '--ui-accent-hover'], ['--ui-primary-active', '--ui-primary-hover'], ['--ui-danger-fill-active', '--ui-danger-fill-hover'], ['--ui-surface-3', '--ui-surface-2'], ['--ui-button-press', '--ui-button-hover']]) {
          const under = resolve(tokens, '--ui-surface', scheme)
          const step = contrast(resolve(tokens, pressed!, scheme, under), resolve(tokens, hover!, scheme, under))
          expect([preset, scheme, pressed, step > 1.03]).toEqual([preset, scheme, pressed, true])
        }
      }
    }
  })

  test('the words of a chosen Button are read under the pointer, too, in every preset and theme', async () => {
    const button = await Bun.file(`${import.meta.dir}/../ui/Button/Button.vue`).text()
    const ground = /\[aria-pressed="true"\]:not\(\[data-variant="primary"\]\):hover[^{]*\{ background: ([^;]+);/.exec(button)![1]!
    expect(ground).toStartWith('color-mix(in srgb, var(--ui-current)')
    const tokensCss = await Bun.file(`${import.meta.dir}/../ui/tokens.css`).text()
    for (const preset of [...new Bun.Glob('*.css').scanSync(`${import.meta.dir}/../ui/presets`)].sort()) {
      const tokens = readTokens(`${tokensCss}\n${await Bun.file(`${import.meta.dir}/../ui/presets/${preset}`).text()}\n:root { --ui-hovered: ${ground}; }`)
      for (const scheme of ['light', 'dark'] as const) {
        const ratio = contrast(resolve(tokens, '--ui-on-current', scheme), resolve(tokens, '--ui-hovered', scheme, resolve(tokens, '--ui-surface', scheme)))
        expect([preset, scheme, ratio >= 4.5 || ratio]).toEqual([preset, scheme, true])
      }
    }
  })

  test('the button of an open menu stands off the page, and what is shut in the menu can be read, in every preset and theme', async () => {
    const tokensCss = await Bun.file(`${import.meta.dir}/../ui/tokens.css`).text()
    for (const preset of [...new Bun.Glob('*.css').scanSync(`${import.meta.dir}/../ui/presets`)].sort()) {
      const tokens = readTokens(tokensCss + '\n' + await Bun.file(`${import.meta.dir}/../ui/presets/${preset}`).text())
      for (const scheme of ['light', 'dark'] as const) {
        const ratio = (front: string, ground: string) => {
          const under = resolve(tokens, ground, scheme)
          return contrast(resolve(tokens, front, scheme, under), under)
        }
        for (const [front, ground, least] of [['--ui-surface-3', '--ui-bg', 1.15], ['--ui-surface-3', '--ui-surface', 1.15], ['--ui-disabled-ink', '--ui-raised', 2], ['--ui-disabled-ink', '--ui-surface', 2]] as const) {
          expect([preset, scheme, front, ground, ratio(front, ground) >= least]).toEqual([preset, scheme, front, ground, true])
        }
      }
    }
  })

  test('the scan reports a colour and ground pair of one rule that nobody declared', () => {
    const source = `<template><p /></template>
<style scoped>
/* declared: ink on surface */
.a { color: var(--ui-ink); background: var(--ui-surface); }
/* exempt: a disabled control */
.b:disabled { background-color: var(--ui-sunk); color: var(--ui-disabled-ink); }
@media (hover: hover) {
  .c:hover { color: var(--ui-muted); background: var(--ui-accent-soft) !important; }
}
/* one side only, or in two rules: not a pair the scan can see */
.d { color: var(--ui-muted); border-color: var(--ui-border); }
.e { background: var(--ui-sunk); }
</style>`
    expect(undeclaredPairs(source)).toEqual([{ fg: '--ui-muted', bg: '--ui-accent-soft', selector: '.c:hover' }])
  })

  test('the Tooltip panel inverts the page: ink ground, surface text (D106)', async () => {
    const tooltip = await Bun.file(`${import.meta.dir}/../ui/Tooltip/Tooltip.vue`).text()
    expect(tooltip).toContain('  background: var(--ui-ink);\n  color: var(--ui-surface);\n  border: var(--ui-border-width) solid var(--ui-surface);\n')
  })

  // One undeclared pair (muted on accent-soft) written in each form the scan has to read.
  const forms: [string, string, string][] = [
    ['var() with spaces', '.s { color: var( --ui-muted ); background: var(  --ui-accent-soft ); }', '.s'],
    ['var() with a fallback', '.f { color: var(--ui-muted, currentColor); background-color: var(--ui-accent-soft, var(--ui-surface)); }', '.f'],
    ['a background shorthand that starts with the token', '.b { color: var(--ui-muted); background: var(--ui-accent-soft) no-repeat; }', '.b'],
    ['the own declarations of a rule that nests', '.n { color: var(--ui-muted); .child { color: var(--ui-ink); } background: var(--ui-accent-soft); }', '.n'],
    ['a nested rule with &', '.p { color: var(--ui-ink); &:hover { color: var(--ui-muted); background: var(--ui-accent-soft); } }', '.p:hover'],
    ['a nested descendant rule', '.d { .row { color: var(--ui-muted); background: var(--ui-accent-soft); } }', '.d .row'],
    ['an at-rule inside a rule', '.m { @media (hover: hover) { color: var(--ui-muted); background: var(--ui-accent-soft); } }', '.m'],
    ['a variant that sets what the rule paints with', '.v { color: var(--_ink); background: var(--_ground); } .v[data-x] { --_ink: var(--ui-muted); --_ground: var(--ui-accent-soft); }', '.v[data-x]'],
    ['the rules of an at-rule', '@media (hover: hover) { .h:hover { background: var(--ui-accent-soft); color: var(--ui-muted); } }', '.h:hover'],
  ]
  for (const [name, css, selector] of forms) {
    test(`the scan reads ${name}`, () => {
      expect(undeclaredPairs(`<style>${css}</style>`)).toEqual([{ fg: '--ui-muted', bg: '--ui-accent-soft', selector }])
    })
  }

  test('ghost Buttons on the top bar change their ground without a fade, so the ink never crosses it', async () => {
    const shell = await Bun.file(`${import.meta.dir}/../ui/AppShell/AppShell.css`).text()
    expect(shell).toContain('.ui-app-shell__actions :deep(.ui-button[data-variant="ghost"]:where(:not([popover] *, dialog *))) { transition: none; }')
  })

  test('the scan sees no pair where the cascade paints none', () => {
    const css = `
      .later { background: var(--ui-accent-soft); color: var(--ui-muted); background: none; }
      .mix { color: var(--ui-muted); background: color-mix(in srgb, var(--ui-accent-soft) 50%, var(--ui-surface)); }
      .gradient { color: var(--ui-muted); background: linear-gradient(var(--ui-accent-soft), var(--ui-surface)); }
      .outer { background: var(--ui-accent-soft); .inner { color: var(--ui-muted); } }
      .part { background: var(--_fill); }
      .whole { --_fill: var(--ui-accent-soft); color: var(--ui-muted); }
    `
    expect(undeclaredPairs(css)).toEqual([])
    // The one that is `!important` is painted, whatever comes after it.
    expect(undeclaredPairs('.x { color: var(--ui-surface); background: var(--ui-bg) !important; background: var(--ui-ink); }')).toEqual([{ fg: '--ui-surface', bg: '--ui-bg', selector: '.x' }])
  })
})

describe('the focus ring of a look', () => {
  test('is another colour than the line a Button has at rest, or has a band between the two', async () => {
    const same: string[] = []
    const base = await Bun.file(`${import.meta.dir}/../ui/tokens.css`).text()
    for (const preset of new Bun.Glob('*.css').scanSync(`${import.meta.dir}/../ui/presets`)) {
      const tokens = readTokens(`${base}\n${await Bun.file(`${import.meta.dir}/../ui/presets/${preset}`).text()}`)
      for (const scheme of ['light', 'dark'] as const) {
        const ring = resolve(tokens, '--ui-focus', scheme)
        const line = resolve(tokens, '--ui-border-strong', scheme)
        // Of one lightness they may still differ in hue, as yellow and white do.
        if (contrast(ring, line) >= 1.5 || Math.hypot(...ring.map((channel, index) => channel - line[index]!)) > 60) continue
        const colour = / (light-dark\(.+\)|var\(.+\)|#\w+)$/.exec(tokens.get('--ui-focus-band')!)?.[1]
        if (!colour || contrast(resolve(tokens.set('--band', colour), '--band', scheme, ring), ring) < 3) same.push(`${preset} ${scheme}`)
      }
    }
    expect(same).toEqual([])
  })

  test('on the plate of the current tab it is drawn in the ink of the plate, which may have the colour of the ring', async () => {
    expect(await Bun.file(`${import.meta.dir}/../ui/Tabs/Tabs.vue`).text()).toContain('[aria-current="page"]):focus-visible::before { outline-color: var(--ui-on-tab); }')
  })
})

describe('the drawing of a look', () => {
  test('is of its own per preset, painted by the token and not by itself, in tiles with a size, and does not fade', async () => {
    const drawn: string[] = []
    for (const preset of new Bun.Glob('*.css').scanSync(`${import.meta.dir}/../ui/presets`)) drawn.push(...[readTokens(await Bun.file(`${import.meta.dir}/../ui/presets/${preset}`).text()).get('--ui-brand-pattern')].filter(value => value !== undefined))
    expect(new Set(drawn).size).toBe(drawn.length)
    for (const pattern of drawn) {
      // Beside the tile there may be layers of the mask that end it: a border, a window as wide as whole things in it.
      const tiles = [...pattern.matchAll(/url\("data:image\/svg\+xml,(<svg .*?<\/svg>)"\) /g)].map(([, svg]) => svg!)
      expect(tiles.length, pattern.slice(0, 60)).toBeGreaterThan(0)
      // It ends where the words begin and does not fade: a layer is there or it is not.
      expect(pattern).not.toMatch(/gradient\([^)]*(transparent, black|black, transparent)/)
      for (const svg of tiles) {
        expect(svg).toMatch(/^<svg xmlns='http:\/\/www\.w3\.org\/2000\/svg' width='\d+' height='\d+'/)
        // A "#" would end the address of the data URI, and any colour but black says nothing in a mask.
        expect(svg).not.toMatch(/#|(fill|stroke)='(?!none|black)/)
      }
    }
  })
})
