import { describe, expect, test } from 'bun:test'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { guidePage, guides, lookFiles, tokenGroups } from '../../../plugins/guides'
import { collect } from '../../../../scripts/pieces/data'
import { readTokens } from '../../../../scripts/contrast-core'
import { looks } from '../../looks'
import { blocksOf } from './blocks'
import { figures } from './figures'
import { order, situations } from './situations'
import { called, sources, weight, wordsIn } from './inspect'
import { groundFor, hex, kindOf, points } from './values'
import { words } from './words'

const root = join(import.meta.dir, '..', '..', '..', '..')

describe('what the guides know at build time', () => {
  test('every look has words, files with their sizes, and a named licence for each face', () => {
    const files = lookFiles(root)
    for (const { preset } of looks) {
      expect(words[preset], preset).toBeDefined()
      expect(looks.map((look) => look.preset)).toContain(words[preset]!.not.take)
      expect(words[preset]!.not.take).not.toBe(preset)
      expect(files[preset]!.faces.length, preset).toBeGreaterThan(1)
      expect(files[preset]!.families.length, preset).toBe(new Set(files[preset]!.faces.map(({ path }) => path.split('/')[2])).size)
      for (const { path, bytes } of [...files[preset]!.faces, files[preset]!.preset, files[preset]!.fonts]) expect([existsSync(join(root, path)), bytes > 0]).toEqual([true, true])
    }
  })
  test('every token on the page is one of the stylesheet, and none is missing', () => {
    const declared = readTokens(readFileSync(join(root, 'ui', 'tokens.css'), 'utf8'))
    const shown = tokenGroups(root).flatMap(({ rows }) => rows.flatMap(({ names }) => names))
    expect(shown.filter((name) => !declared.has(name))).toEqual([])
    expect([...declared.keys()].filter((name) => !shown.includes(name) && !/^--ui-(gray|blue|red|green|amber)-/.test(name))).toEqual([])
  })
  test('a colour is drawn as a colour, a time as a time', () => {
    expect(['--ui-bg', '--ui-on-primary', '--ui-border', '--ui-radius-card', '--ui-duration', '--ui-ease', '--ui-space-4', '--ui-z-toast'].map((name) => kindOf(name))).toEqual(['ground', 'ink', 'line', 'radius', 'time', 'curve', 'space', 'plain'])
  })
  test('the browser says whether it is a colour, whatever the name sounds like', () => {
    expect(['--ui-chrome-scheme', '--ui-nav-edge', '--ui-nav-drop', '--ui-nav-corner'].map((name) => kindOf(name, false))).toEqual(['plain', 'plain', 'plain', 'radius'])
    expect(['--ui-link', '--ui-field-ground', '--ui-button-word', '--ui-bg', '--ui-border'].map((name) => kindOf(name, true))).toEqual(['ink', 'ground', 'ink', 'ground', 'line'])
  })
  test('ids weigh more than classes, classes more than elements, and :where() nothing', () => {
    expect([':where(.ui-card)', 'button', '.ui-button', '.ui-button:hover', '.a:not(.b, #c)', ':is(h1, .x)::before', "[data-look='a,b'] > p", 'tr:nth-child(2n + 1)'].map(weight)).toEqual([0, 1, 100, 200, 10100, 101, 101, 101])
  })
  test('a token is what the declaration that wins says it is, not one that happens to be worth the same', () => {
    const style = document.createElement('style')
    style.textContent = ":root { --ui-x: var(--ui-a); --ui-y: 1rem; --ui-z: var(--ui-a) } :root[data-look='own'] { --ui-x: var(--ui-b) } :root { --ui-x: var(--ui-c); --ui-z: color-mix(in srgb, var(--ui-a), red) }"
    document.head.append(style)
    document.documentElement.dataset['look'] = 'own'
    const source = sources(document)
    expect(['--ui-x', '--ui-y', '--ui-z', '--ui-gone'].map(source)).toEqual(['--ui-b', undefined, undefined, undefined])
    style.remove()
    delete document.documentElement.dataset['look']
  })
  test('a part is called by the words one sees, whole and the first few of many', () => {
    expect(called(['Overview', 'Customers', 'Orders', '8', 'Settings'])).toBe('Overview, Customers, Orders …')
    expect([called(['Orders', '8']), called(['Bäckerei Thormählen & Söhne GmbH', 'Kiel']), called([])]).toEqual(['Orders, 8', 'Bäckerei Thormählen & Söhne GmbH …', ''])
    const link = document.createElement('a')
    link.innerHTML = '<span>Orders</span><span aria-hidden="true">8</span><span class="ui-visually-hidden">8 late</span>'
    // What a browser says of it; this one draws nothing.
    Object.defineProperty(link, 'innerText', { value: 'Orders\n8\n8 late' })
    expect(wordsIn(link)).toEqual(['Orders', '8'])
    const box = document.createElement('label')
    box.innerHTML = '<input type="checkbox"><span class="ui-visually-hidden">Select all</span>'
    Object.defineProperty(box, 'innerText', { value: 'Select all' })
    expect(wordsIn(box)).toEqual(['Select all'])
  })
  test('an ink is drawn on a ground there is', () => {
    const declared = readTokens(readFileSync(join(root, 'ui', 'tokens.css'), 'utf8'))
    const inks = [...declared.keys()].filter((name) => kindOf(name) === 'ink')
    expect(inks.filter((name) => !declared.has(groundFor(name)))).toEqual([])
  })
  test('values read as a person writes them', () => {
    expect(hex('rgb(28, 98, 64)')).toBe('#1c6240')
    expect(hex('rgba(19, 37, 27, 0.12)')).toBe('#13251b, 12 %')
    expect(hex('color(srgb 1 0.5 0)')).toBe('#ff8000')
    const spring = points('linear(0, 0.5 25%, 1)')
    expect(spring).toEqual([[0, 0], [0.25, 0.5], [1, 1]])
    expect(points('cubic-bezier(0.2, 0, 0, 1)').at(-1)).toEqual([1, 1])
  })
  test('patterns have a title and a line, and no word for the maintainer reaches the page', () => {
    for (const { slug, title, line } of guides(root)) {
      const { lead, chapters, pieces } = guidePage(root, slug)
      const text = [lead, ...chapters.map(({ html }) => html)].join('\n').replace(/<[^>]+>/g, '')
      expect([slug, title !== '', line !== '', chapters.length > 0, pieces.length > 0]).toEqual([slug, true, true, true, true])
      expect([slug, text.match(/\bD\d+\b|\(P\d+\)/g)]).toEqual([slug, null])
    }
  })
  test('a guide leads to the pieces it names, once in each chapter', () => {
    const { lead, chapters, pieces } = guidePage(root, 'building-a-list-page')
    expect(lead).toContain('<a href="/pages/ListPage" data-to>')
    const shape = chapters.find(({ id }) => id === 'shape-top-to-bottom')!.html
    expect(shape.match(/<a href="\/ui\/blocks\/SearchTable" data-to>/g)).toHaveLength(1)
    expect(pieces.map(({ name }) => name)).toContain('Dialog')
  })
  test('code in a guide stands apart to be copied, in a list it stays in the list, and no word is lost', () => {
    expect(blocksOf('<p>a</p><pre class="code"><code>x</code></pre><ul><li><pre><code>y</code></pre></li></ul>')).toEqual([{ html: '<p>a</p>' }, { code: 'x' }, { html: '<ul><li><pre><code>y</code></pre></li></ul>' }])
    for (const { slug } of guides(root)) for (const { html } of guidePage(root, slug).chapters) {
      const bare = (text: string): string => text.replace(/<[^>]+>/g, '').replace(/\s+/g, '')
      expect(bare(blocksOf(html).map(({ html: words, code }) => words ?? code).join(''))).toBe(bare(html))
    }
  })
  test('every guide has its place in the list, once', () => {
    expect([...order].sort()).toEqual(guides(root).map(({ slug }) => slug))
  })
  test('a piece shown in a guide has an example to show', () => {
    const shown = [...situations.flatMap((situation) => situation.guides.map(({ piece }) => piece)), ...Object.values(figures).map(({ piece }) => piece)].filter((path) => path !== undefined)
    const able = collect(root).entries.filter(({ preview }) => preview).map(({ path }) => path)
    expect(shown.length).toBeGreaterThan(5)
    expect(shown.filter((path) => !able.includes(path))).toEqual([])
  })
  test('every figure stands at a chapter that is there, and takes the place of a table that is there', () => {
    for (const [at, { instead }] of Object.entries(figures)) {
      const [slug, id] = at.split('/') as [string, string]
      const chapter = guidePage(root, slug).chapters.find((each) => each.id === id)
      expect([at, chapter !== undefined, !instead || chapter!.html.includes('<table')]).toEqual([at, true, true])
    }
  })
})
