import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import ts from 'typescript'
import { addressOf, home } from '../demo/src/site/files/prompts'
import type { Item } from './copy/item'
import { siteFiles } from './site'
import { emptied, problems } from './site/check'
import { isPiece, published, readCollection, type Files } from './site/collection'
import type { LookData } from './site/looks'
import { exampleCode } from './site/pieces'
import { inProject } from './site/registry'

const root = join(import.meta.dir, '..')
const shell = '<!doctype html>\n<html lang="en">\n  <head>\n    <title>govengers/ui</title>\n  </head>\n  <body>\n    <div id="app"></div>\n  </body>\n</html>\n'
const collection = readCollection(root)
let files: Files
beforeAll(async () => { files = await siteFiles(collection, { shell, base: '/ui/' }) })
const text = (address: string): string => files.get(address) as string

describe('the published files', () => {
  test('every address leads somewhere, every file is one read, every order is closed', () => {
    expect(problems(files, home, '/ui/')).toEqual([])
  })

  test('every piece has a page, its Markdown and its files; patterns, looks and applications have both pages', () => {
    for (const card of collection.cards) {
      const address = addressOf(card)
      expect(files.has(`${address}.html`), address).toBe(true)
      expect(files.has(`${address}.md`), address).toBe(true)
      if (isPiece(card) && card.files.length > 0) expect(files.has(`r/${card.name}.json`), card.name).toBe(true)
      // The modules may stand there by their names alone, each as `ui/<name>.md`.
      if (card.group === 'Modules' && address === `ui/${card.name}`) expect(text('llms.txt')).toMatch(new RegExp(`[ [(]${card.name}[)\\],.]`))
      else expect(text('llms.txt')).toContain(`](${address}.md)`)
    }
    for (const look of collection.looks) for (const ending of ['md', 'json', 'html']) expect(files.has(`looks/${look.preset}.${ending}`)).toBe(true)
    // A contrast of a colour that is another one by name is found under that one, not left out.
    for (const look of collection.looks) expect(text(`looks/${look.preset}.md`).split('## Contrast, measured')[1]!.split('\n## ')[0]!.match(/^\| `/gm), look.preset).toHaveLength(12)
    for (const sample of collection.samples) for (const address of [`apps/${sample.id}.md`, `app/${sample.id}/index.html`]) expect(files.has(address), address).toBe(true)
    // An address whose last part may be left out has a page without it.
    for (const address of ['accounting/vat', 'documents/library', 'erp/receiving']) expect(files.has(`app/${address}.html`), address).toBe(true)
    for (const address of ['index.html', 'components.html', 'looks.html', 'patterns.html', 'foundations.html', 'apps.html', 'agents.html', '404.html']) expect(files.has(address), address).toBe(true)
  })

  test('the page of every look measures the same pairs, also where one ground is another one by name', () => {
    const measured = (name: string): string[] => String(files.get(`looks/${name}.md`)).match(/^\| `--ui-[\w-]+` on `--ui-[\w-]+`/gm) ?? []
    const all = measured(collection.looks[0]!.preset)
    expect(all).toContain('| `--ui-focus` on `--ui-bg`')
    for (const look of collection.looks) expect(measured(look.preset), look.preset).toEqual(all)
  })

  test('as data a contrast is said once: the words of a ghost Button are the ink by name, or the link', () => {
    for (const look of collection.looks) {
      const { colours, contrast } = JSON.parse(text(`looks/${look.preset}.json`)) as LookData
      const of = (name: string): string[] => contrast.filter(pair => pair.text === name).map(pair => pair.ground)
      const same = colours['--ui-button-word'] as string
      expect(of(same), look.preset).toContain('--ui-surface')
      expect(of('--ui-button-word').filter(ground => of(same).includes(ground)), look.preset).toEqual([])
    }
  })

  test('a page names what is to be installed for all of it, a recipe also what to review it with', () => {
    // date-fns comes with format and dates, not with the recipe's own files.
    expect(text('pages/ListPage.md')).toMatch(/^- npm: `date-fns@[^`]+`, `vue-i18n@/m)
    expect(text('pages/ListPage.md')).toContain('- Review with: the questions of `choice-overload`')
    expect(text('ui/Button.md')).not.toContain('Review with')
  })

  test('above an example stands the command for all it imports, and a copy names the base it stands on', () => {
    expect(text('ui/Chart.md')).toContain('It takes more pieces: `bun copy.ts Chart Card format`.\n\n```vue')
    expect(text('ui/Button.md')).toContain('- Copied first, in this order: foundation, Icon,')
    // What the command brings holds every file that the code under it names.
    const items = new Map(collection.cards.map(card => [card.name, card]))
    for (const card of collection.cards.filter(isPiece)) {
      const page = text(`${addressOf(card)}.md`)
      const [, code = ''] = /```vue\n([\s\S]*?)```/.exec(page) ?? []
      const names = [...page.slice(0, page.indexOf('```vue')).matchAll(/It takes more pieces: `bun copy\.ts ([^`]+)`/g)].at(-1)?.[1] ?? card.name
      const brought = names.split(' ').flatMap(name => items.get(name)!.order).flatMap(name => items.get(name)!.files)
      const lacks = [...code.matchAll(/from '@\/((?:ui|pages)\/[^']+)'/g)].map(([, path]) => (path!.includes('.vue') ? path! : `${path!}.ts`)).filter(path => !brought.includes(path) && path !== 'ui/messages.ts')
      expect(lacks, card.name).toEqual([])
    }
  })

  test('a usual call that is an excerpt says which names are the page\'s, and where the others come from', () => {
    expect(text('ui/Menu.md')).toContain('An excerpt: `invoice`, `edit`, `states` and `askToVoid` are your page\'s, `t` is from `useI18n()`.\n\n```vue')
    expect(text('ui/Chart.md')).toContain('`formatDate`, `formatDateTime` and `formatNumber` are from `@/ui/format`, `t` and `locale` are from `useI18n()`.\n\nIt takes more pieces: `bun copy.ts Chart Card format`.')
    expect(text('ui/blocks/FileUpload.md')).not.toContain('An excerpt')
  })

  test('a piece says where its data comes from: descriptors, only the types of the client, a server that signs in', () => {
    expect(text('ui/Button.md')).toContain('- Data: plain props.')
    expect(text('ui/blocks/ConnectionBanner.md')).toContain('- Data: live, over the client in `src/api/`. "With livewire" below says what to hand over. Not begun with `start`: first [the plugin](')
    expect(text('ui/blocks/RangePicker.md')).toContain('imports from `src/api/`, which has to be there: from the generator of govengers/livewire, or `bun copy.ts mock-server`')
    expect(text('ui/session.md')).toContain('It needs a server with govengers/auth.')
    expect(text('ui/submit.md')).not.toContain('- Data:')
  })

  test('a sample says what each view shows, with links to the pieces and the guides, and where its rows stand', () => {
    const chat = text('apps/chat.md')
    expect(chat).toContain('| `/files` | A table with a picture of the marked row')
    expect(chat).toContain('[Lightbox](../ui/blocks/Lightbox.md)')
    expect(chat).toContain('[building-a-form](../patterns/building-a-form.md)')
    expect(chat).toContain('States of every view: `?show=loading`')
    expect(chat).toContain('No calls: Loftbell keeps its rows')
    expect(chat).toContain('/demo/src/samples/chat/README.md)')
    // The starter is the recipes as they are and has no guide of its own.
    expect(text('apps/starter.md')).toContain('- **Orders** `/orders`, [')
    for (const sample of collection.samples) {
      const page = text(`apps/${sample.id}.md`)
      if (sample.id !== 'starter') expect(page, sample.id).toContain('\n## One thing, one place\n')
      expect(page, sample.id).not.toContain('## Where a change goes')
      expect(page, sample.id).toContain('\n## Data\n')
      expect(page, sample.id).not.toMatch(/Calls: \.|\(\.\*\)/)
    }
  })

  test('a link in code stays as it is written: it belongs to the application somebody makes', () => {
    expect(text('patterns/adding-the-in-app-agent.md')).toContain('`[Order 1042](/orders/1042)`')
  })

  test('a page says what it is without a script', () => {
    const page = text('ui/Button.html')
    expect(page).toContain('<title>Button - govengers/ui</title>')
    expect(page).toMatch(/<meta name="description" content="Button in [^"]+" \/>/)
    expect(page).toContain('<link rel="alternate" type="text/markdown" href="/ui/ui/Button.md" />')
    expect(page).toContain('<link rel="describedby" type="text/plain" href="/ui/llms.txt" />')
    expect(page).toContain('<h1>Button</h1>')
    // A link of the card leads to a page here, not to the Markdown.
    expect(page).toContain('href="/ui/ui/Menu"')
    const titles = [...files].filter(([address]) => address.endsWith('.html') && !address.endsWith('/index.html')).map(([, content]) => /<title>(.*?)<\/title>/.exec(content as string)![1])
    expect(new Set(titles).size).toBe(titles.length)
  })

  test('the example of a page holds nothing that only this site has, and no more than one read of it', () => {
    const examples = collection.cards.filter(isPiece).flatMap(card => exampleCode(card).map(code => ({ name: card.name, code })))
    expect(examples.length).toBeGreaterThan(80)
    expect(examples.filter(({ code }) => /from '@\/(fake|papers|pictures|site|samples)\//.test(code)).map(({ name }) => name)).toEqual([])
    expect(text('ui/EmptyState.md')).toContain('\n## The usual call\n')
    expect(text('ui/AppShell.md').match(/^## Example/gm)).toHaveLength(1)
  })

  test('the skill carries the digest of what is served', () => {
    const { skills: [skill] } = JSON.parse(text('.well-known/agent-skills/index.json')) as { skills: { name: string; description: string; url: string; digest: string }[] }
    expect(skill!.digest).toBe(`sha256:${createHash('sha256').update(text(`.well-known/agent-skills/${skill!.url}`)).digest('hex')}`)
    expect(skill!.description.length).toBeLessThanOrEqual(1024)
  })

  test('an item: files with their place, stamped, imports as a project has them', () => {
    const item = JSON.parse(text('r/ListPage.json')) as Item
    expect(item.type).toBe('registry:item')
    expect(item.files.map(file => file.target)).toContain('~/src/pages/ListPage/ListPage.vue')
    expect(item.files[0]!.content).toStartWith(`<!-- govengers/ui ListPage @ ${collection.commit} -->\n`)
    expect(item.files[0]!.content).toContain("from '@/api/api'")
    expect(item.meta.order.at(-1)).toBe('ListPage')
    // What its card says it uses, all of it and nothing else, on top of the ground every piece stands on.
    const { uses } = collection.cards.find(card => card.name === 'ListPage')!
    expect(uses).toContain('Table')
    expect(item.registryDependencies).toEqual(['foundation', ...uses].map(name => `${home}r/${name}.json`))
  })

  test('the number of a decision leaves the prose and the comments, never the code', () => {
    const code = "// One listener (D41).\nconst total = sum(D42) // Kept, D7, for later.\nconst note = 'Invoice (D42)'\n/* Two lines\n   of it (D1, D2). */\n"
    expect(inProject(code, 'x.ts')).toBe("// One listener.\nconst total = sum(D42) // Kept, for later.\nconst note = 'Invoice (D42)'\n/* Two lines\n   of it. */\n")
    expect(inProject('Copy it (D1).', 'x.md')).toBe('Copy it.')
  })

  test('a link of a card to a file that is not there stops the site', () => {
    expect(published(collection, 'See [Menu](../Menu/Menu.md) and `[x](gone.md)`.', 'ui/Button/Button.md', 'ui/Button.md')).toBe('See [Menu](Menu.md) and `[x](gone.md)`.')
    expect(() => published(collection, 'See [Menu](../Menu/Mneu.md).', 'ui/Button/Button.md', 'ui/Button.md')).toThrow('ui/Button/Button.md: leads to ui/Menu/Mneu.md')
  })

  test('another address: nothing points to the public one', async () => {
    const url = 'http://127.0.0.1:4173/ui/'
    const local = await siteFiles(collection, { shell, base: '/ui/', url })
    expect(problems(local, url, '/ui/')).toEqual([])
    expect([...local].filter(([address, content]) => typeof content === 'string' && !address.endsWith('.html') && content.includes(home)).map(([address]) => address)).toEqual([])
  })
})

describe('the check', () => {
  const broken = (change: (files: Files) => void): string[] => { const copy: Files = new Map(files); change(copy); return problems(copy, home, '/ui/') }
  test('finds a link to nothing, a long dash, a file too long, an open order', () => {
    expect(broken(all => all.set('ui/Button.md', 'See [Old](Old.md).'))).toEqual(['ui/Button.md: leads to ui/Old.md, where nothing is'])
    expect(broken(all => all.set('agents.html', '<a href="/ui/checklist">the list</a>'))).toEqual(['agents.html: leads to checklist, where nothing is'])
    expect(broken(all => all.set('looks.md', '`--ui-accent-ink`'))).toEqual(['looks.md: names --ui-accent-ink, which no file declares or reads'])
    expect(broken(all => all.set('looks.md', 'one \u2014 two'))).toEqual(['looks.md: holds a long dash (U+2014)'])
    expect(broken(all => all.set('llms.txt', 'x'.repeat(19_000)))[0]).toContain('llms.txt: 19000 bytes, at most 18432')
    expect(broken(all => all.set('r/badge.json', all.get('r/Badge.json')!))).toContain('r/badge.json: is r/Badge.json on a disk that does not tell capitals apart')
    expect(problems(new Map([['index.html', '<script src="/ui/assets/gone.js"></script><img src="/ui/assets/there.svg">']]), home, '/ui/', new Set(['assets/there.svg']))).toEqual(['index.html: leads to assets/gone.js, where nothing is'])
    // C comes before the one that needs it, and still after B, which needs it as well.
    const item = (name: string, needs: string[], order: string[]): [string, string] => [`r/${name}.json`, JSON.stringify({ name, registryDependencies: needs.map(each => `${home}r/${each}.json`), files: [], meta: { order } })]
    const order = (...of: string[]): string[] => problems(new Map([item('A', ['B'], of), item('B', ['C'], ['C', 'B']), item('C', [], ['C'])]))
    expect([order('C', 'B', 'A'), order('B', 'C', 'A'), order('C', 'B', 'C', 'A')]).toEqual([[], ['r/A.json: B needs C, which its order does not bring first'], ['r/A.json: its order names C twice']])
    const alone = JSON.parse(text('r/Badge.json')) as Item
    alone.files[0]!.content += "import x from '../Gone/x'"
    expect(broken(all => all.set('r/Badge.json', JSON.stringify(alone)))).toContain(`r/Badge.json: ${alone.files[0]!.path} imports src/ui/Gone/x, which does not come with it`)
    expect(broken(all => all.delete('r/Icon.json')).some(line => line.includes('its order names Icon, which has no item'))).toBe(true)
  })
  test('finds a property whose value the minifier took', () => {
    expect(emptied('tr>*{color:red;border-image:}td{mask:;--ui-x:;top:0}a:hover{left:0}')).toEqual(['border-image', 'mask'])
  })
})

describe('copy.ts', () => {
  const folder = mkdtempSync(join(tmpdir(), 'ui-site-'))
  afterAll(() => rmSync(folder, { recursive: true, force: true }))

  test('is right by its own types, with nothing but Bun\'s beside it, and every name in it stands for one thing', () => {
    const command = text('copy.ts')
    const { options } = ts.convertCompilerOptionsFromJson({ target: 'ES2022', module: 'ESNext', moduleResolution: 'bundler', lib: ['ES2022'], types: ['bun'], strict: true, exactOptionalPropertyTypes: true, noUncheckedIndexedAccess: true, noUnusedLocals: true, noUnusedParameters: true, erasableSyntaxOnly: true, verbatimModuleSyntax: true, skipLibCheck: true, noEmit: true }, root)
    const file = join(root, 'copy.ts')
    const host = ts.createCompilerHost(options)
    const { getSourceFile } = host
    host.getSourceFile = (name, language, ...more) => name === file ? ts.createSourceFile(name, command, language) : getSourceFile(name, language, ...more)
    const program = ts.createProgram([file], options, host)
    expect(ts.getPreEmitDiagnostics(program).map(({ messageText, start = 0 }) => `${command.slice(0, start).split('\n').length}: ${ts.flattenDiagnosticMessageText(messageText, ' ')}`)).toEqual([])
    // Two interfaces of one name become one, and the types say nothing about it.
    const names = program.getSourceFile(file)!.statements.flatMap(statement => ts.isVariableStatement(statement) ? statement.declarationList.declarations.map(({ name }) => name.getText()) : ts.isFunctionDeclaration(statement) || ts.isClassDeclaration(statement) || ts.isInterfaceDeclaration(statement) || ts.isTypeAliasDeclaration(statement) ? [statement.name!.text] : [])
    expect(names.length).toBeGreaterThan(40)
    expect(names.filter((name, index) => names.indexOf(name) !== index)).toEqual([])
  })

  test('is no video for the browser: what leads to it on a page downloads it', () => {
    expect(text('agents.html')).toContain('<a href="/ui/copy.ts" download>')
    expect(text('ui/Button.html')).toContain('<a href="/ui/copy.ts" download>')
  })

  test('is one file that copies from the site it stands on, also from one that says "too many requests" the first time', async () => {
    let first = true
    const server = Bun.serve({ hostname: '127.0.0.1', port: 0, fetch: request => { if (first) { first = false; return new Response('', { status: 429 }) } const content = files.get(new URL(request.url).pathname.slice('/ui/'.length)); return content === undefined ? new Response('', { status: 404 }) : new Response(content as BodyInit) } })
    try {
      const command = text('copy.ts')
      expect([...command.matchAll(/^import .* from '([^']+)'$/gm)].filter(([, from]) => !from!.startsWith('node:'))).toEqual([])
      expect(command).toContain('/** Writes a file of the collection, unless there is one that somebody may have changed. */')
      writeFileSync(join(folder, 'copy.ts'), command)
      writeFileSync(join(folder, 'package.json'), '{}')
      const child = Bun.spawn([process.execPath, 'copy.ts', 'Badge', '--from', `http://127.0.0.1:${server.port}/ui`], { cwd: folder, stdout: 'pipe', stderr: 'pipe' })
      expect(await new Response(child.stderr).text()).toBe('')
      expect(await child.exited).toBe(0)
      expect(readFileSync(join(folder, 'src/ui/Badge/Badge.vue'), 'utf8')).toContain('ui-badge')
      // The letters of a look are files of their own: from the same site, whole.
      const look = Bun.spawn([process.execPath, 'copy.ts', 'look', 'ledger', '--from', `http://127.0.0.1:${server.port}/ui`], { cwd: folder, stdout: 'pipe', stderr: 'pipe' })
      expect(await new Response(look.stderr).text()).toBe('')
      const [font] = [...new Bun.Glob('src/ui/fonts/**/*.woff2').scanSync(folder)]
      expect(readFileSync(join(folder, font!)).subarray(0, 4).toString()).toBe('wOF2')
    } finally { await server.stop(true) }
  })
})
