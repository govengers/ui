import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'bun:test'
import { parse } from 'vue/compiler-sfc'
import { around, sections } from '../markdown'
import { collect, leading, listens, overrides } from './data'
import { highlight } from './highlight'
import { addressOf, prose } from './prose'
import { withoutNumbers } from '../numbers'

const root = join(import.meta.dir, '..', '..')
const all = collect(root)
const pages = all.entries.map(({ path }) => all.piece(path))
const button = all.piece('ui/Button')
const plainText = (html: string): string => html.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&')

describe('code', () => {
  test('a token has the class of its kind, and the text stays letter by letter', () => {
    const code = '<template>\n  <Button v-if="a && b" label="Save">{{ x }}</Button>\n</template>'
    const html = highlight(code, 'vue')
    expect(plainText(html)).toBe(code)
    expect(html).toContain('<i class="t">Button </i>')
    expect(html).toContain('<i class="s">&quot;Save&quot;</i>')
  })
  test('a part keeps the colours it has in the whole', () => {
    const code = 'const a = 1\nconst b = "two"\n'
    expect(highlight(code, 'ts', 12, 23)).toBe(highlight('const b = "two"', 'ts', 0, 11))
  })
})

describe('words', () => {
  const { inline } = prose('ui/Sheet/Sheet.md', new Set(['ui/Dialog/Dialog.md', 'ui/format.md']))
  test('a link between cards is an address of the site, any other file one of the repository', () => {
    expect(inline('[Dialog](../Dialog/Dialog.md)')).toBe('<a href="/ui/Dialog" data-to="/ui/Dialog">Dialog</a>')
    expect(inline('[format](../format.md)')).toBe('<a href="/ui/format" data-to="/ui/format">format</a>')
    expect(prose('ui/Sheet/Sheet.md', new Set(['ui/format.md']), '/ui/').inline('[format](../format.md#dates)')).toBe('<a href="/ui/ui/format#dates" data-to="/ui/format#dates">format</a>')
    expect(inline('[tokens](../tokens.css)')).toContain('href="https://github.com/govengers/ui/blob/main/ui/tokens.css"')
    expect(addressOf('ui/blocks/Board/Board.md')).toBe('ui/blocks/Board')
  })
  test('a place on the same page, or in a file of the repository, stays one', () => {
    expect(inline('[Props](#props)')).toBe('<a href="/ui/Sheet#props" data-to="/ui/Sheet#props">Props</a>')
    expect(inline('[D9](../../docs/design.md#d9)')).toContain('href="https://github.com/govengers/ui/blob/main/docs/design.md#d9"')
  })
  test('a word in angle brackets is read, a key stays one', () => {
    expect(inline('The cross is named "Remove <text>".')).toBe('The cross is named &quot;Remove &lt;text&gt;&quot;.')
    expect(inline('<kbd>Esc</kbd> closes')).toBe('<kbd>Esc</kbd> closes')
  })
  test('a warning begins with its statement, whole and never cut inside code or brackets', () => {
    expect(leading('Inside a flex row it needs a width (`flex: 1` or `width: 100%`): container queries make it so.')).toBe('**Inside a flex row it needs a width (`flex: 1` or `width: 100%`)**: container queries make it so.')
    expect(leading('Never two at once. The second waits.')).toBe('**Never two at once**. The second waits.')
    expect(leading('One statement alone.')).toBe('One statement alone.')
  })
  test('numbers of decisions go, the sentence stays', () => {
    expect(withoutNumbers('slides in (D23). Two (D93, D120), three (see D4 to D6).')).toBe('slides in. Two, three.')
    expect(withoutNumbers('16 px (`--ui-field-text-min`, D84), from the runtime (livewire D66)')).toBe('16 px (`--ui-field-text-min`), from the runtime')
    expect(withoutNumbers('One way per job (P2, D22): one Button (P9). From app-map\n(D28). A tour, livewire D66 says')).toBe('One way per job: one Button. From app-map. A tour, livewire says')
    expect(withoutNumbers('walks (D28: plans come from the server)')).toBe('walks (plans come from the server)')
  })
})

describe('the page of a piece', () => {
  test('every piece has one, with links that lead somewhere', () => {
    expect(pages.length).toBe(all.entries.length)
    const known = new Set(all.entries.map(({ path }) => path))
    for (const page of pages) {
      const alternatives = page.instead.flatMap(({ pieces }) => pieces)
      for (const path of [...alternatives, ...page.usedBy, ...page.copy.map(({ path }) => path)]) expect([page.name, known.has(path) || path.startsWith('patterns/') ? '' : path]).toEqual([page.name, ''])
      expect(page.copy.at(-1)!.name).toBe(page.name)
      expect(page.copy.flatMap(({ files }) => files).every(({ bytes }) => bytes > 0)).toBe(true)
    }
  })
  test('the controls find the piece in its first example and the code around it', () => {
    const { target } = button
    expect(target!.tag).toBe('Button')
    const code = `${target!.before}&lt;Button${target!.attributes.map(({ text }) => ` ${text}`).join('')}${target!.empty ? ' /' : ''}&gt;${target!.after}`
    expect(plainText(code).replace(/\s+/g, ' ')).toBe(plainText(button.examples[0]!.template).replace(/\s+/g, ' '))
  })
  test('the first example takes what the stage sets behind its own props, the others stay as they are', () => {
    const first = all.example('ui/Button', 0)
    expect(first).toContain(` v-bind="${overrides}"`)
    expect(first).toContain("from '@/site/pieces/overrides'")
    expect(first).toContain(`from '${root}/ui/Button/Button.vue'`)
    expect(all.example('ui/Button', 1)).not.toContain(overrides)
    // A tag can have one v-bind only: what the example binds itself stays, before what the stage sets.
    expect(all.example('ui/PageHeader', 0)).toContain(` v-bind="{ ...steady, ...${overrides} }">`)
  })
  test('only an example that answers to keys from anywhere, or lies over the page, gets a document of its own', () => {
    expect(listens("useShortcuts('Invoices', [{ keys: 'd', label: 'Dense rows', run: () => { dense.value = true } }])")).toBe(true)
    expect(listens("useShortcuts('Text', tools.map(({ name }) => ({ run: () => turn(name) })), { scope: toolbar })\nconst dense = ref(false)")).toBe(false)
    // Ten examples of a Button stood in ten frames with ten toolbars, because it can draw the key of a shortcut.
    expect(button.examples.filter(({ alone }) => alone)).toEqual([])
    expect(all.piece('ui/Menu').examples.filter(({ alone }) => alone).length).toBe(1)
    expect(all.piece('ui/Spotlight').examples.every(({ alone }) => alone)).toBe(true)
  })
  test('what a card says around a table reaches the page: a shape, an example, what the component exposes', () => {
    const { notes } = all.piece('ui/Table')
    expect(plainText(notes.props!.after)).toContain('sortable')
    expect(plainText(all.piece('ui/blocks/Composer').notes.events!.after)).toContain('takeBack')
    // Every word of the four sections, in the table or around it, for every card.
    const words = (text: string): string[] => plainText(text.replace(/<\/?(?:t[hdr]|p|div|li|h3)\b/g, ' $&')).match(/[A-Za-z]{4,}/g) ?? []
    for (const page of pages) {
      const source = sections(readFileSync(join(root, page.card), 'utf8'))
      const all = new Set(words(JSON.stringify([page.props, page.events, page.slots, page.keys, page.notes, page.noEvents, page.more]).replaceAll('\\n', ' ')))
      for (const title of ['Props', 'Events', 'Slots']) {
        const { before, after } = around(source.get(title))
        const lost = words(withoutNumbers(source.get(title)?.includes('|') ? `${before} ${after}` : '').replace(/\]\([^)]*\)/g, ']').replace(/^#+ .*$/gm, '')).filter(word => !all.has(word))
        expect({ card: page.card, title, lost }).toEqual({ card: page.card, title, lost: [] })
      }
    }
  })
  test('an example names the pieces it imports beside those that come along', () => {
    expect(all.piece('ui/Table').examples[0]!.also).toEqual(['EmptyState', 'Input', 'undo'])
    expect(button.examples[0]!.also).toEqual([])
    expect(button.examples.find(({ title }) => title === 'A bill to approve')!.also).toEqual(['Card', 'submit'])
  })
  test('every example can be read as a component', () => {
    const broken = all.entries.flatMap(({ path }) => Array.from({ length: all.counts.get(path)! }, (_, index) => all.example(path, index)).filter(code => parse(code).errors.length > 0).map(() => path))
    expect(broken).toEqual([])
  })
})
