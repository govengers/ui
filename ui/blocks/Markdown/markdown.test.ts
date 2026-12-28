import { describe, expect, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import type { WindowLike } from 'dompurify'
import { createMarkdownRenderer, escapeHtml } from './markdown'

// jsdom, not happy-dom: DOMPurify supports jsdom, and happy-dom let javascript: URLs through.
const { window } = new JSDOM('', { url: 'https://app.example/board' })
const render = createMarkdownRenderer(window as unknown as WindowLike & { location: { origin: string } })

describe('createMarkdownRenderer', () => {
  test('renders headings, task lists, tables and code', () => {
    const html = render('# Plan\n\n- [ ] open\n- [x] done\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n```js\nx < 1\n```')
    expect(html).toContain('<h3 data-rank="1">Plan</h3>')
    expect(html).toContain('type="checkbox"')
    expect(html).toContain('checked')
    expect(html).toContain('<table>')
    expect(html).toContain('<span>js</span>')
    expect(html).toContain('<pre class="ui-fade-x"><code>x &lt; 1\n</code></pre>')
  })

  test('drops script URLs and event handlers', () => {
    const html = render('[x](javascript:alert(1)) [y](JaVaScRiPt:alert(1)) ![i](data:text/html,x "t") [z](data:text/html;base64,PHNjcmlwdD4=)')
    const dom = new JSDOM(html).window.document
    expect(html).not.toMatch(/javascript:/i)
    expect(dom.querySelector('[href^="data:"], [src^="data:text"]')).toBeNull()
    expect(dom.querySelectorAll('a')).toHaveLength(3)
  })

  test('shows raw HTML as text', () => {
    const html = render('<script>alert(1)</script>\n\nhi <img src=x onerror=alert(1)>')
    expect(html).not.toContain('<script')
    expect(html).not.toContain('<img')
    expect(html).toContain('&lt;script&gt;')
  })

  test('opens foreign links in a new tab without opener, keeps own links', () => {
    const html = render('[ext](https://other.example/a) [own](/tasks/1)')
    expect(html).toContain('<a href="https://other.example/a" title="other.example" target="_blank" rel="noopener noreferrer nofollow">ext<span class="ui-markdown__away" aria-hidden="true">\u2060<svg')
    expect(html).toContain('<a href="/tasks/1">own</a>')
  })

  test('keeps images with safe sources only', () => {
    expect(render('![chart](/files/a.png)')).toContain('<img src="/files/a.png" alt="chart">')
    expect(render('![chart](https://app.example/files/a.png)')).toContain('src="https://app.example/files/a.png"')
    expect(render('![p](data:image/png;base64,iVBO)')).toContain('src="data:image/png;base64,iVBO"')
    expect(render('![s](data:image/svg+xml;base64,PHN2Zz4=)')).not.toContain('src=')
    expect(render('![b](blob:https://app.example/1f2e)')).toContain('src="blob:https://app.example/1f2e"')
    expect(render('[b](blob:https://app.example/1f2e)')).not.toContain('blob:')
  })

  test('loads images from foreign hosts only when they are named', () => {
    expect(render('![t](https://evil.example/t.png?q=secret)')).not.toContain('src=')
    expect(render('![t](//evil.example/t.png)')).not.toContain('src=')
    const withHost = createMarkdownRenderer(window as unknown as WindowLike & { location: { origin: string } }, { imageHosts: ['https://files.example'] })
    expect(withHost('![a](https://files.example/a.png)')).toContain('src="https://files.example/a.png"')
    expect(withHost('![a](https://files.example.evil/a.png)')).not.toContain('src=')
  })

  test('judges an image by the URL the browser loads, not by its text', () => {
    // Character references reach the attribute decoded; the URL parser reads \ as /, drops tabs
    // and strips C0 controls, so each of these loads from evil.example in a browser.
    for (const source of [
      '![c](&#x5C;&#x5C;evil.example/b.png?q=secret)',
      '![d](/&#x5C;evil.example/x.png)',
      '![e](/&Tab;/evil.example/x.png)',
      '![f](ht&Tab;tps://evil.example/x.png)',
      '![g](&#1;https://evil.example/x.png)',
    ]) expect(render(source)).not.toContain('src=')
    expect(render('![r](files/a.png)')).toContain('src="files/a.png"')
  })

  test('without a DOM or a window it shows the text, never unsanitised HTML', () => {
    expect(createMarkdownRenderer({} as WindowLike)('<b>x</b> **y**')).toBe('<p>&lt;b&gt;x&lt;/b&gt; **y**</p>')
    expect(createMarkdownRenderer(undefined)('**y**')).toBe('<p>**y**</p>')
  })
})

describe('what a reader sees', () => {
  test('a link that claims another address says where it goes', () => {
    expect(render('[https://bank.example](https://evil.example/a)')).toContain('(evil.example)')
    expect(render('[bank.example](https://www.bank.example/a)')).not.toContain('(')
    expect(render('https://bank.example/a')).not.toContain('(')
  })

  test('the highest heading takes the wanted level, the others follow', () => {
    const html = render('## A\n\n### B', { headingLevel: 4 })
    expect(html).toContain('<h4 data-rank="1">A</h4>')
    expect(html).toContain('<h5 data-rank="2">B</h5>')
    // A level the text leaves out is none: two that stand beside each other stay beside each other.
    const levels = [...render('## A\n\n##### B\n\n##### C\n\n### D\n\n## E').matchAll(/<h(\d)/g)].map(([, level]) => level)
    expect(levels).toEqual(['3', '4', '4', '4', '3'])
  })

  test('a column of figures stands right without being told, long texts may wrap', () => {
    const html = render('| What | Sum | Note |\n|---|---|---|\n| a | 1,284.60 EUR | short |\n| b | - | a remark that is longer than the others |')
    expect(html).toContain('<td align="right">1,284.60 EUR</td>')
    expect(html).toContain('<td data-words="true" data-long="true">short</td>')
    expect(html).toContain('<td data-words="true">a</td>')
  })

  test('dates, times and numbers of a table stay on one line where words may take a second one', () => {
    const html = render('| Order | Customer | Due | At |\n|---|---|---|---|\n| SO-10300 | Bar Centrale | Nov 27 | 2:45 PM |\n| SO-10311 | Kiosk 24 am Nordpark | - | 11:30 AM |')
    expect([...html.matchAll(/<th scope="col"( data-words="true")?>(\w+)/g)].map(([, words, name]) => [name, words !== undefined])).toEqual([['Order', false], ['Customer', true], ['Due', false], ['At', false]])
  })

  test('an @ becomes a name only for people who are known', () => {
    const names = { ada: 'Ada <b>' }
    expect(render('@ada and @bob, a@ada', { names })).toContain('<span class="ui-markdown__mention">@Ada &lt;b&gt;</span> and @bob')
    expect(render('@constructor', { names })).toBe('<p>@constructor</p>')
    expect(render('git@ada:archive (@ada) **@ada** `@ada`', { names }).match(/ui-markdown__mention/g)).toHaveLength(2)
    expect(render('git@ada:archive', { names })).toContain('git@ada:archive')
  })

  test('a link says where it goes before what its author calls it', () => {
    expect(render('[Plan](https://other.example/x "Latest")')).toContain('title="other.example"')
    expect(render('[Plan](/x "Latest")')).toContain('title="Latest"')
  })

  test('half a command cannot be copied, the ones above it can', () => {
    const copies = (source: string, streaming: boolean) => render(source, { streaming }).match(/ui-markdown__copy/g)?.length ?? 0
    const code = '```\na\n```\n\n```sql\ndelete from bookings'
    expect([copies(code, true), copies(code, false), copies(`${code}\n\`\`\``, true)]).toEqual([1, 2, 2])
    const indented = 'Then:\n\n    select * from orders'
    expect([copies(indented, true), copies(`- one\n\n      ls`, true), copies(indented, false), copies(`${indented}\n\nDone.`, true)]).toEqual([0, 0, 1, 1])
  })

  test('a text that grows leaves the blocks above as they are', () => {
    const [first, second] = [render.blocks('One.\n\nTwo **is', { streaming: true }), render.blocks('One.\n\nTwo **is** here', { streaming: true })]
    expect(first![0]).toBe(second![0]!)
    expect(first![1]).toContain('<strong>is</strong>')
  })

  test('character references are read once, in an address and in words', () => {
    expect(render('[a](/x?a=1&amp;b=2) ![AT&amp;T](/a.png)')).toContain('<a href="/x?a=1&amp;b=2">a</a> <img src="/a.png" alt="AT&amp;T">')
    expect(render('| R&amp;D &lt;i&gt; |\n|---|\n| `&amp;` |')).toContain('aria-label="R&amp;D &lt;i&gt;"')
  })

  test('links by reference are found over the blocks', () => {
    expect(render('[a][1]\n\n[1]: /tasks')).toContain('<a href="/tasks">a</a>')
  })
})

test('escapeHtml', () => {
  expect(escapeHtml(`<a href="x">'&'</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;')
})

describe('notes', () => {
  test('a quote that begins with its kind is a note with a sign and a word; anything else stays a quote', () => {
    const html = render('> [!WARNING]\n> The *old* key stops today.\n> - [ ] change it', { notes: { warning: 'Achtung' } })
    expect(html).toContain('<div class="ui-markdown__note" data-kind="warning"><svg')
    expect(html).toContain('<p class="ui-markdown__note-name">Achtung</p><p>The <em>old</em> key stops today.</p>')
    expect(html).toContain('ui-markdown__task')
    expect(render('> [!tip]\n> a')).toContain('data-kind="tip"')
    for (const quote of ['> [!SHOUT]\n> a', '> so [!NOTE]', '> [!NOTE] in a line']) expect(render(quote)).toStartWith('<blockquote>')
  })
})

test('a character reference is the character, in a text as in the name of its table', () => {
  const dom = new JSDOM(render('R&amp;D pays 5&nbsp;%, \\&amp; stays, `&amp;` too\n\n| R&amp;D | b |\n|---|---|\n| &lt;b&gt; | 2 |')).window.document
  expect(dom.querySelector('p')!.textContent).toBe('R&D pays 5\u00a0%, &amp; stays, &amp; too')
  expect([dom.querySelector('th')!.textContent, dom.querySelector('[role="region"]')!.getAttribute('aria-label')]).toEqual(['R&D', 'R&D, b'])
  expect(dom.querySelector('td')!.innerHTML).toBe('&lt;b&gt;')
})
