import { expect, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import { createMarkdownRenderer } from './markdown'
import { closeTail } from './tail'

const all = (pairs: Record<string, string>): void => { for (const [written, shown] of Object.entries(pairs)) expect([written, closeTail(written)]).toEqual([written, shown]) }

test('an open mark at the end is closed, one that has only begun is held back', () => {
  all({
    'It is **very': 'It is **very**',
    'It is **very ': 'It is **very** ',
    'It is **very*': 'It is **very**',
    'It is **very** good': 'It is **very** good',
    'It is **': 'It is ',
    'It is *so': 'It is *so*',
    'It is ***so': 'It is ***so***',
    'It is **very *so': 'It is **very *so***',
    'It is _so': 'It is _so_',
    'It is ~~so': 'It is ~~so~~',
    'Run `bun te': 'Run `bun te`',
    'Run `': 'Run ',
    '* one\n* two': '* one\n* two',
    '- **one\n- two': '- **one\n- two',
  })
})

test('what is no mark is left alone', () => {
  all({
    'The price is 5 * 3 = 15 EUR': 'The price is 5 * 3 = 15 EUR',
    '5*3 and 2*4': '5*3 and 2*4',
    'about ~5 kg': 'about ~5 kg',
    'the file_name of': 'the file_name of',
    'an \\*escaped': 'an \\*escaped',
    'at https://a.example/x_y_*z': 'at https://a.example/x_y_*z',
    '`a * b` and': '`a * b` and',
  })
})

test('half a link shows its words, half a picture nothing', () => {
  all({
    'See [the pla': 'See the pla',
    'See [the plan]': 'See the plan',
    'See [the plan](https://exa': 'See the plan',
    'See [the **pla': 'See the **pla**',
    'See [the plan](/a) now': 'See [the plan](/a) now',
    'Here ![the pla': 'Here ',
    'Here ![the plan](/a': 'Here ',
  })
})

test('a line that is only a mark so far waits: it would be a heading, an empty dot, a quote', () => {
  all({
    'Three things:\n-': 'Three things:',
    '- a\n- ': '- a',
    '- a\n- [ ]': '- a',
    '- a\n2.': '- a',
    'So:\n\n##': 'So:\n\n',
    'So:\n\n``': 'So:\n\n',
    'So:\n\n> [!WARN': 'So:\n\n',
    'In 2': 'In 2',
  })
})

test('a table comes row by row, each once it is whole, and its head with the first of them', () => {
  all({
    'Here:\n\n| a | b |': 'Here:\n\n',
    'Here:\n\n| a | b |\n|---|--': 'Here:\n\n',
    'Here:\n| a | b |\n|---|--': 'Here:\n',
    'Here:\n\n| a | b |\n|---|---|\n| c | 1,': 'Here:\n\n',
    'Here:\n\n| a | b |\n|---|---|\n| c | 1,240 |\n| d | 9': 'Here:\n\n| a | b |\n|---|---|\n| c | 1,240 |\n',
  })
})

test('a table without lines at its edges waits for whole rows, too', () => {
  all({
    'Val | Amt\n---|---\nA | 1,': '',
    'Val | Amt\n---|---\nA | 1,240\nB | 9': 'Val | Amt\n---|---\nA | 1,240\n',
    'this | that': 'this | that',
  })
})

test('nothing is touched inside a code block or before the last block', () => {
  all({
    '```\na ** b': '```\na ** b',
    '```\na\n``': '```\na',
    '```\na ** b\n```\nIt is **so': '```\na ** b\n```\nIt is **so**',
    'a **b\n\nc': 'a **b\n\nc',
  })
})

// The whole promise: whatever letter an answer has come to, what stands there is how it will read.
test('letter by letter nothing flashes by that is not in the finished text', () => {
  const window = new JSDOM('', { url: 'https://app.example' }).window
  const render = createMarkdownRenderer(window as never)
  const words = (source: string, streaming: boolean): string => {
    const root = window.document.createElement('div')
    root.innerHTML = render(source, { streaming })
    return root.textContent!.replace(/\s+/g, '')
  }
  const texts = [
    '**Three invoices** are late, 5 * 3 in all. The oldest is from [Ostwind **Logistics**](/customers/ostwind), see ![a plan](/plan.png) here.\n\n| Invoice | *Late* by |\n|---|--:|\n| `2611-0087` | **21 days** |\n| a_b | ~~no~~ |\n\nI can *write* them.',
    '## First\n\nText with `code * here` and __bold__, ***both***.\n\n- one **b**\n- [x] done\n- [ ] open *it*\n  1. deeper\n\n> said _so_\n\n```ts\nconst a = `x`\n```\n\nAfter **it**.\n\n---\n\nEnd.',
    '> [!WARNING]\n> The *old* key stops today.\n\nThen go on.',
    'Steps:\n1. Stop\n   ```bash\n   stop **it**\n   ```\n2. Start *again*, **now**: (**yes**) "*no*".',
  ]
  const flashes = texts.flatMap((text) => {
    const end = words(text, false)
    return [...text].map((_, at) => text.slice(0, at)).filter((part) => !end.startsWith(words(part, true))).map((part) => `${part.slice(-24)} -> ${words(part, true).slice(-24)}`)
  })
  expect(flashes).toEqual([])
})

test('a fence that is set in by four is a line of the code: half a command is never one to copy', () => {
  const { window } = new JSDOM('', { url: 'https://app.example/' })
  const render = createMarkdownRenderer(window as unknown as Parameters<typeof createMarkdownRenderer>[0])
  const copies = (source: string): boolean => render(source, { streaming: true }).includes('ui-markdown__copy')
  expect(copies('~~~text\n    ~~~\nnext')).toBe(false)
  expect(copies('~~~text\n  ~~~\nnext')).toBe(true)
  expect(copies('1. Stop:\n   ~~~bash\n   stop\n   ~~~\n2. Then')).toBe(true)
})
