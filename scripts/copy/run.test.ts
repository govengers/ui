import { afterEach, describe, expect, test } from 'bun:test'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parse } from 'vue/compiler-sfc'
import { checkout } from '../copy'
import { itemOf, run } from './run'

const source = checkout()
const made: string[] = []
afterEach(() => { for (const folder of made.splice(0)) rmSync(folder, { recursive: true, force: true }) })

/** An empty folder and the command in it: what it printed, and whether it was content. */
function project(files: Record<string, string> = {}) {
  const root = mkdtempSync(join(tmpdir(), 'ui-copy-'))
  made.push(root)
  for (const [path, text] of Object.entries(files)) writeFileSync(join(root, path), text)
  const read = (path: string): string => readFileSync(join(root, path), 'utf8')
  const copy = async (...args: string[]): Promise<{ code: number; said: string }> => {
    const lines: string[] = []
    const code = await run([...args, '--to', root], source, line => lines.push(line))
    return { code, said: lines.join('\n') }
  }
  return { root, read, has: (path: string) => existsSync(join(root, path)), copy }
}

describe('copy', () => {
  test('start puts a whole project into an empty folder, in the look, without a gap', async () => {
    const { copy, read, has } = project()
    const { code, said } = await copy('start', 'ledger', '--name', 'Strazze')
    expect(code).toBe(0)
    expect(said).toContain('bun install')
    expect(JSON.parse(read('package.json')).name).toBe('strazze')
    expect(read('src/main.ts')).toContain("import './ui/presets/ledger.css'")
    expect(read('src/App.vue')).toContain('title="Strazze" layout="top"')
    expect(read('DESIGN.md')).toContain('FigureDashboard')
    for (const path of ['package.json', 'src/mock/engine.ts', 'src/api/runtime.ts', 'src/ui/fonts/epunda-sans/OFL.txt', 'docs/ui/workbooks/build-page/CONTEXT.md', '.claude/skills/ui-page/SKILL.md', '.gitignore', 'AGENTS.md']) expect(has(path), path).toBe(true)
    for (const path of [...new Bun.Glob('**/*.{ts,vue,md,html,json}').scanSync({ cwd: made.at(-1)!, dot: true })]) expect(read(path), path).not.toMatch(/%[A-Z]{3,}%/)
    // A second start changes nothing.
    expect((await copy('start', 'ledger', '--name', 'Strazze')).said).toContain('nothing, all of it was there')
  })

  test('without a name it says where the product still has none', async () => {
    const { copy, read } = project()
    const { said } = await copy('start', 'ledger')
    const [, files = ''] = /"New product" until you write its name into (.+)/.exec(said) ?? []
    expect(files.split(', ')).toEqual(expect.arrayContaining(['index.html', 'src/App.vue', 'src/router.ts']))
    for (const file of files.split(', ')) expect(read(file)).toContain('New product')
    expect((await project().copy('start', 'ledger', '--name', 'Strazze')).said).not.toContain('New product')
  })

  test('a name with signs of its own stays one: an apostrophe, a quote, an ampersand', async () => {
    const name = 'O\'Brien & "Sons" <1920> `$1`'
    const { copy, read } = project()
    expect((await copy('start', 'ledger', '--name', name)).code).toBe(0)
    expect(JSON.parse(read('package.json')).name).toBe('o-brien-sons-1920-1')
    const [, alone, behind] = /document\.title = to\.meta\.title === undefined \? (.+) : (`.+`) \}/.exec(read('src/router.ts'))!
    expect(new Function('to', `return [${alone}, ${behind}]`)({ meta: { title: 'Orders' } })).toEqual([name, `Orders - ${name}`])
    const said = JSON.stringify(parse(read('src/App.vue')).descriptor.template!.ast!.children, (key, value) => key === 'loc' ? undefined : value)
    expect(said).toContain(JSON.stringify(name))
    expect(read('index.html')).toContain('<title>O\'Brien &amp; &quot;Sons&quot; &lt;1920> `$1`</title>')
  })

  test('with a server: the client comes before anything is started, and the texts of the frame come along', async () => {
    const { copy, read } = project()
    const { said } = await copy('start', 'ledger', '--livewire')
    expect(said).toMatch(/src\/api\/ first[\s\S]*bun install/)
    expect(read('src/ui/messages.ts')).toContain('signOutSlow:')
    expect((await checkout().item('project-livewire'))!.meta.messages).toHaveProperty(['ui.signOutSlow'])
  })

  test('with a server: the sign-in carries the name of the shell', async () => {
    const { copy, read } = project()
    expect((await copy('start', 'ledger', '--name', 'Strazze', '--livewire')).code).toBe(0)
    expect(read('src/App.vue')).toContain('title="Strazze"')
    expect(read('src/LoginRoute.vue')).toContain('<LoginPage name="Strazze"')
  })

  test('both shapes have what an application has once: the history, the toasts, and the list of keys with the switch for single letters', async () => {
    for (const flags of [[], ['--livewire']]) {
      const { copy, read, has } = project()
      expect((await copy('start', 'ledger', ...flags)).code).toBe(0)
      for (const once of ['provideUndo()', '<Toast />', '<ShortcutSheet v-model="keysOpen" />']) expect(read('src/App.vue').split(once), once).toHaveLength(2)
      expect(has('src/ui/ShortcutSheet/ShortcutSheet.vue')).toBe(true)
    }
  })

  test('both shapes take feedback, have the page to work through it, and a microphone for who builds them, switched in one place', async () => {
    for (const flags of [[], ['--livewire']]) {
      const { copy, read, has } = project()
      expect((await copy('start', 'ledger', ...flags)).code).toBe(0)
      for (const path of ['src/pages/Feedback/Feedback.vue', 'src/pages/Feedback/useNewReports.ts', 'src/ui/blocks/FeedbackCapture/FeedbackCapture.vue', 'src/ui/blocks/Commentary/Commentary.vue', 'scripts/commentary/vite.ts', 'docs/ui/workbooks/work-through-feedback/CONTEXT.md']) expect(has(path), path).toBe(true)
      expect(read('src/feedback.ts')).toMatch(/^ {2}users: true,$/m)
      expect(read('src/feedback.ts')).toMatch(/^ {2}commentary: 'dev',$/m)
      expect(read('src/router.ts')).toMatch(/\.\.\.\(feedback\.users \? \[\{\s+path: '\/feedback'/)
      expect(read('src/App.vue')).toContain('<FeedbackCapture v-if="feedback.users"')
      expect(read('src/App.vue')).toMatch(/speaks = .*isOpen\(feedback\.commentary/)
      expect(read('src/main.ts')).toContain('if (feedback.users || isOpen(feedback.commentary, true)) installFeedbackBuffer()')
      expect(read('vite.config.ts')).toContain('commentaryDesk()')
      // With a sign-in only administrators get there and see the way.
      expect(read('src/router.ts').includes("role: 'admin'")).toBe(flags.length > 0)
      expect(has('src/mock/feedback.ts')).toBe(flags.length === 0)
      expect(read('src/ui/messages.ts')).toContain('feedbackReceived:')
    }
  })

  test('start beside work that is there: files stay, the new ones lie beside them', async () => {
    const { root, copy, read } = project({ 'package.json': '{ "name": "mine", "dependencies": { "vue": "3.0.0" } }', 'index.html': '<p>mine</p>', 'AGENTS.md': '# Mine\n' })
    const { said } = await copy('start', 'slate')
    expect(read('index.html')).toBe('<p>mine</p>')
    expect(read('index.html.new')).toContain('/src/main.ts')
    expect(said).toContain('index.html.new')
    expect(JSON.parse(read('package.json'))).toMatchObject({ name: 'mine', dependencies: { vue: '3.0.0', 'vue-router': expect.any(String) }, scripts: { dev: 'vite' } })
    expect(read('AGENTS.md')).toMatch(/^# Mine\n\n## Interface \(govengers\/ui\)\n/)
    // Somebody began to merge in it: a second start leaves that.
    writeFileSync(join(root, 'index.html.new'), 'half merged')
    await copy('start', 'slate')
    expect(read('index.html.new')).toBe('half merged')
  })

  test('tokens the project wrote itself, without any record: what a piece adds to them makes them no copy that --update may replace', async () => {
    const { root, copy, read } = project({ 'package.json': '{}' })
    mkdirSync(join(root, 'src/ui'), { recursive: true })
    writeFileSync(join(root, 'src/ui/tokens.css'), ':root { --ui-accent: hotpink; }\n')
    await copy('Badge')
    expect(read('src/ui/tokens.css')).toContain('--ui-space-1')
    await copy('Badge', '--update')
    expect(read('src/ui/tokens.css')).toContain('hotpink')
  })

  test('a piece brings what it needs, stamped, and says what to install and to read', async () => {
    const { copy, read, has } = project({ 'package.json': '{}' })
    const { said } = await copy('CopyButton')
    expect(read('src/ui/CopyButton/CopyButton.vue')).toMatch(/^<!-- govengers\/ui CopyButton @ \w+ -->\n/)
    expect(has('src/ui/Icon/Icon.vue')).toBe(true)
    expect(has('src/ui/CopyButton/CopyButton.demo.vue')).toBe(false)
    expect(said).toMatch(/bun add .*vue-i18n@/)
    expect(said).toContain("import CopyButton from '@/ui/CopyButton/CopyButton.vue'")
    expect(said).toContain('patterns/adding-to-an-app-that-exists.md')
    expect(read('src/ui/INDEX.md')).toContain('| CopyButton |')
  })

  test('what somebody changed stays; --update brings the untouched rest up to date', async () => {
    const { root, copy, read } = project({ 'package.json': '{}' })
    await copy('Badge', 'Icon')
    const [mine, old] = ['src/ui/Badge/Badge.vue', 'src/ui/Icon/Icon.vue']
    writeFileSync(join(root, mine), `${read(mine)}<!-- mine -->\n`)
    // As if Icon had been copied from an older commit.
    const record = JSON.parse(read('src/ui/copied.json')) as Record<string, string>
    writeFileSync(join(root, old), 'old')
    record[old] = new Bun.CryptoHasher('sha256').update('old').digest('hex').slice(0, 16)
    writeFileSync(join(root, 'src/ui/copied.json'), JSON.stringify(record))
    expect((await copy('Badge', 'Icon')).said).toContain(`kept      ${old}, ${mine}`)
    writeFileSync(join(root, 'src/ui/INDEX.md'), read('src/ui/INDEX.md').replace(/^(\| Icon \|.*\| )[^|]+\|$/m, '$1our signs |'))
    const { said } = await copy('Badge', 'Icon', '--update')
    expect(said).toContain('updated   Icon')
    expect(said).not.toContain('nothing, all of it was there')
    expect(read('src/ui/INDEX.md')).toMatch(/^\| Icon \| primitive \| \w+ \| our signs \|$/m)
    expect(read(old)).toContain('<template>')
    expect(read(mine)).toContain('<!-- mine -->')
  })

  /** A project whose copies are older than the command: files with a commit in their first line, and no record. `was` is what that commit said. */
  function older(copies: Record<string, { was: string; now?: string }>, main = '') {
    const { root, read, has } = project({ 'package.json': '{}' })
    const put = (path: string, text: string): void => { mkdirSync(join(root, path, '..'), { recursive: true }); writeFileSync(join(root, path), text) }
    put('src/main.ts', main)
    for (const [path, { was, now = was }] of Object.entries(copies)) put(`src/${path}`, now.replace(/^/, path.endsWith('.vue') ? `<!-- govengers/ui ${path.split('/').at(-2)} @ 9fe8ba1 -->\n` : path.endsWith('.css') ? `/* govengers/ui ${path.slice(3, -4)} @ 9fe8ba1 */\n` : `// govengers/ui ${path.split('/').at(-2)} @ 9fe8ba1\n`))
    const update = async (...args: string[]): Promise<string> => {
      const lines: string[] = []
      await run([...args, '--to', root], { ...source, was: async (commit, path) => (commit === '9fe8ba1' ? copies[path]?.was : undefined) }, line => lines.push(line))
      return lines.join('\n')
    }
    return { root, read, has, put, update }
  }

  test('--update alone brings every copy in src/ui up to date that still says what its commit said, also without a record', async () => {
    const { read, has, update } = older({
      'ui/tokens.css': { was: ':root { --ui-red-500: red; }\n' },
      'ui/presets/neutral.css': { was: ':root { --ui-accent: blue; }\n' },
      'ui/Badge/Badge.vue': { was: '<template><b><slot /></b></template>\n' },
      'ui/Card/Card.vue': { was: '<template><div /></template>\n', now: '<template><div class="mine" /></template>\n' },
      'ui/Popover/Popover.vue': { was: '<template><div popover /></template>\n' },
      'ui/Popover/place.ts': { was: 'export const place = 1\n' },
    }, "import './ui/tokens.css'\nimport './ui/presets/neutral.css'\n")
    expect(await update('Badge')).toMatch(/6 copies are from before src\/ui\/copied\.json: \S+patterns\/updating-older-copies\.md .* --update, without a name/)
    const said = await update('--update')
    expect(read('src/ui/tokens.css')).not.toContain('--ui-red-500')
    expect(read('src/ui/Badge/Badge.vue')).toContain('ui-badge')
    expect(said).toMatch(/updated .*look-neutral/)
    // Changed here: it stays, and what to merge lies beside it.
    expect(read('src/ui/Card/Card.vue')).toContain('class="mine"')
    expect(read('src/ui/Card/Card.vue.new')).toContain('ui-card')
    expect(said).toContain('1. 5 copies are from before')
    expect(said).toContain('Merge, then delete: src/ui/Card/Card.vue.new\n')
    // Its piece has it no more: nobody but the project knows who still imports it.
    expect(has('src/ui/Popover/place.ts')).toBe(true)
    expect(said).toContain('left over src/ui/Popover/place.ts:')
    // What the entry file does not load yet.
    expect(said).toContain("src/main.ts: import './ui/motion.css' and './ui/fonts/neutral.css'")
  })

  test('after the first --update there is a record: what was merged by hand is asked about again only when there is something newer', async () => {
    const { root, read, has, put, update } = older({ 'ui/Card/Card.vue': { was: '<template><div /></template>\n', now: '<template><div class="mine" /></template>\n' } })
    await update('--update')
    put('src/ui/Card/Card.vue', `${read('src/ui/Card/Card.vue.new')}<!-- mine -->\n`)
    expect(await update('--update')).toContain('Merge, then delete: src/ui/Card/Card.vue.new')
    rmSync(join(root, 'src/ui/Card/Card.vue.new'))
    const said = await update('--update')
    expect(said).not.toMatch(/kept|Merge|copies are from before/)
    expect(has('src/ui/Card/Card.vue.new')).toBe(false)
    expect(read('src/ui/Card/Card.vue')).toContain('<!-- mine -->')
  })

  test('a commit that cannot be read makes no copy an untouched one, and --update without any copy says so', async () => {
    const { read, put, update } = older({})
    expect(await update('--update')).toStartWith('no copy in ')
    put('src/ui/Badge/Badge.vue', '<!-- govengers/ui Badge @ abcdef1 -->\n<template><b /></template>\n')
    expect(await update('--update')).toContain('unknown   src/ui/Badge/Badge.vue: the commit in the first line cannot be read')
    expect(read('src/ui/Badge/Badge.vue')).toContain('<b />')
  })

  test('a commit that cannot be asked for now stops --update before it writes: nothing is taken for changed for good', async () => {
    const { root, read, has, put } = older({})
    put('src/ui/tokens.css', '/* govengers/ui tokens @ 9fe8ba1 */\n:root { --ui-red-500: red; }\n')
    const offline = { ...source, was: async (): Promise<never> => { throw new Error('no network') } }
    await expect(run(['--update', '--to', root], offline, () => {})).rejects.toThrow('no network')
    expect(has('src/ui/copied.json')).toBe(false)
    // A copy of one piece does not hang on it.
    expect(await run(['Badge', '--to', root], offline, () => {})).toBe(0)
    expect(read('src/ui/tokens.css')).toContain('--ui-red-500')
  })

  test('the place of a file names its item', async () => {
    const items = await Promise.all((await source.known()).items.filter(({ name }) => !/^project|^mock-server$/.test(name)).map(({ name }) => source.item(name)))
    const files = items.flatMap(item => item!.files.filter(({ target }) => /^~\/src\/ui\/.*\.(vue|ts|css)$/.test(target)).map(({ target }) => [target.slice(2), item!.name]))
    expect(files.length).toBeGreaterThan(300)
    expect(files.filter(([path, name]) => itemOf(path!) !== name)).toEqual([])
  })

  test('a checkout reads what a commit said', async () => {
    expect(await source.was('HEAD', 'LICENSE')).toContain('Apache License')
    expect(await source.was('0000000', 'LICENSE')).toBeUndefined()
  })

  test('--update never takes a file the project had before its first copy, however often something was added to it', async () => {
    const { root, copy, read } = project({ 'package.json': '{}' })
    mkdirSync(join(root, 'src/ui'), { recursive: true })
    writeFileSync(join(root, 'src/ui/messages.ts'), "export const messages = {\n  en: {\n    ui: {\n      local: 'mine',\n    },\n  },\n}\n")
    await copy('Button')
    expect(read('src/ui/messages.ts')).toContain('keyShift:')
    await copy('CopyButton', '--update')
    expect(read('src/ui/messages.ts')).toContain("local: 'mine'")
  })

  test('what needs the live client says so, also where only a type or another piece asks for it', async () => {
    const { copy } = project({ 'package.json': '{}' })
    expect((await copy('RangePicker')).said).toMatch(/src\/api\/ is missing, and RangePicker imports from it.*mock-server/)
    expect((await copy('Stepper')).said).toMatch(/src\/api\/ is missing, and .*LiveForm/)
    expect((await copy('Badge')).said).not.toContain('src/api')
    await copy('mock-server')
    expect((await copy('RangePicker')).said).not.toContain('is missing')
  })

  test('a recipe for records of the project: folder, names, and what it takes from the api', async () => {
    const { copy, read } = project({ 'package.json': '{}' })
    const { said } = await copy('ListPage', '--as', 'invoice,invoices')
    expect(read('src/pages/Invoices/ListPage.vue')).toContain("from './invoices.list'")
    expect(read('src/pages/Invoices/ListPage.vue')).toContain("from '@/api/api'")
    expect(read('src/pages/Invoices/ListPage.vue')).not.toMatch(/customer/i)
    expect(read('src/pages/Invoices/actions.ts')).toContain('Creates an invoice')
    expect(said).toContain('calls.createInvoice')
    expect(said).toContain("live['invoices.distinct']")
    expect(said).toContain('NewInvoice.vue')
    // Two kinds of records from one recipe are two lines.
    await copy('ListPage', '--as', 'order,orders')
    expect(read('src/ui/INDEX.md')).toContain('| Invoices/ListPage | page |')
    expect(read('src/ui/INDEX.md')).toContain('| Orders/ListPage | page |')
    expect((await copy('ListPage', '--as', 'invoice')).said).toStartWith('--as takes two words')
  })

  test('a second recipe of the same records brings its own texts and actions', async () => {
    const { copy, read } = project({ 'package.json': '{}' })
    await copy('ListPage', '--as', 'invoice,invoices')
    const list = read('src/pages/Invoices/messages.ts')
    const { said } = await copy('DetailPage', '--as', 'invoice,invoices')
    expect(said).not.toContain('kept')
    expect(read('src/pages/Invoices/messages.ts')).toBe(list)
    expect(read('src/pages/Invoices/DetailPage.messages.ts')).toContain('detail')
    expect(read('src/pages/Invoices/DetailPage.vue')).toContain("from './DetailPage.actions'")
    expect((await copy('DetailPage', '--as', 'invoice,invoices')).said).toContain('nothing, all of it was there')
  })

  test('words that a recipe uses itself, or that hold the word of the recipe, make no page that does not compile', async () => {
    const { copy, read, has } = project({ 'package.json': '{}' })
    // The list has `users`, who own its records.
    const { code, said } = await copy('ListPage', '--as', 'user,users')
    expect([code, said]).toEqual([1, expect.stringContaining('a name users of its own in ListPage.vue, beside customers')])
    expect(has('src')).toBe(false)
    // What JavaScript keeps for itself, and what an arrow of the recipe takes.
    expect((await copy('ListPage', '--as', 'case,cases')).said).toStartWith('JavaScript keeps case for itself. Nothing is written')
    expect((await copy('ListPage', '--as', 'row,rows')).said).toContain('a name row of its own')
    for (const words of ['invoice,invoices', 'supportCase,supportCases', 'order,orders', 'supplier,suppliers', 'member,members']) expect((await copy('ListPage', '--as', words, '--dry')).code, words).toBe(0)
    await copy('ListPage', '--as', 'customerGroup,customerGroups')
    expect(read('src/pages/CustomerGroups/ListPage.vue')).toContain("from './customerGroups.list'")
    expect(read('src/ui/INDEX.md')).toContain('| CustomerGroups/ListPage | page |')
    expect(read('src/ui/INDEX.md')).toContain('customerGroups list')
  })

  test('--as names records: a home page has none and keeps its folder', async () => {
    const { copy, has } = project({ 'package.json': '{}' })
    for (const name of ['Dashboard', 'SettingsPage', 'FileUpload']) expect(await copy(name, '--as', 'invoice,invoices'), name).toEqual({ code: 1, said: expect.stringContaining('--as is for ListPage, DetailPage and Directory') })
    expect((await copy('ListPage', 'FileUpload', '--as', 'invoice,invoices', '--dry')).code).toBe(0)
    const { said } = await copy('Dashboard')
    expect(has('src/pages/Dashboard/Dashboard.vue')).toBe(true)
    expect(said).toContain('Dashboard shows records of the samples')
    expect(said).toContain('live.customers')
  })

  test('a dry run says what the real one does, and not that it is done', async () => {
    const files = { 'package.json': '{}', 'index.html': '<p>mine</p>' }
    const folder = (said: string): string => said.replace(/into .*/g, '')
    for (const words of [['start', 'ledger'], ['ListPage', 'DetailPage', '--as', 'invoice,invoices']]) {
      const [dry, real] = [project(files), project(files)]
      const planned = await dry.copy(...words, '--dry')
      expect(planned.said).toMatch(/^to write {2}\d+ files/m)
      expect(folder(planned.said).replace(/^to write {2}/gm, 'written   ')).toBe(folder((await real.copy(...words)).said))
      expect(dry.has('src')).toBe(false)
      expect(dry.has('index.html.new')).toBe(false)
    }
  })

  test('another look: what to change in the entry, the frame and the contract', async () => {
    const { copy } = project()
    await copy('start', 'ledger')
    const { said } = await copy('look', 'slate')
    expect(said).toContain("'./ui/presets/slate.css' in place of the look that is there; AppShell takes layout=\"bar\"")
    expect(said).toContain('DESIGN.md: the look')
  })

  test('.gitignore gets the lines it lacks, whatever stands in it', async () => {
    const { copy, read } = project({ '.gitignore': 'node_modules/\ncoverage\n' })
    await copy('start', 'slate')
    expect(read('.gitignore')).toBe('node_modules/\ncoverage\ndist\n.DS_Store\n*.local\ncopy.ts\n')
    expect((await copy('start', 'slate')).said).not.toContain('.gitignore')
  })

  test('a project that signs in on a server is not sent to the server in the browser', async () => {
    const { copy } = project()
    await copy('start', 'slate', '--livewire')
    const { said } = await copy('FileUpload')
    expect(said).toContain('This project signs in there')
    expect(said).not.toContain('mock-server')
  })

  test('a merge that somebody began outlives a second start', async () => {
    const { root, copy, read } = project({ 'package.json': '{}', 'index.html': '<p>mine</p>' })
    await copy('start', 'slate')
    expect((await copy('start', 'slate')).said).not.toContain('From an earlier run')
    writeFileSync(join(root, 'index.html.new'), '<p>half merged</p>')
    expect((await copy('start', 'slate')).said).toContain('From an earlier run and left as they are: index.html.new')
    expect(read('index.html.new')).toBe('<p>half merged</p>')
  })

  test('the base styles for an app of its own reach no element outside the pieces', async () => {
    const { copy, read } = project({ 'package.json': '{}' })
    const { said } = await copy('pieces-base', 'Badge', 'Input')
    expect(said.match(/adding-to-an-app-that-exists/g)).toHaveLength(1)
    const css = read('src/ui/pieces-base.css').replace(/\/\*[\s\S]*?\*\//g, '')
    const outside = css.slice(0, css.indexOf('@scope')) + css.slice(css.indexOf('\n}\n', css.indexOf('@scope')) + 3)
    // In a scope a selector does not mean the outermost element: a page with padding was wider than its place.
    expect(css).toContain('*, *::before, *::after, *:where(:scope), *:where(:scope)::before, *:where(:scope)::after { box-sizing: border-box; }')
    expect(css).toContain(':focus-visible, :focus-visible:where(:scope) {')
    expect(css).toContain('button, input, select, textarea { font: inherit; color: inherit; }')
    // Capitals, a width and bold labels that an app gives its bare elements stay outside, also at a Button without a piece around it.
    expect(css).toMatch(/ button, .* button:where\(:scope\), .*\{ text-transform: none; \}/)
    expect(css).toMatch(/ input, .* input:where\(:scope\), .*\{ width: auto; letter-spacing: normal; \}/)
    expect(css).toContain('label { font-weight: inherit; }')
    // Its rule for the focus wins over a class alone: the ring of a field is that of its box, not a second one at the native element.
    expect(read('src/ui/Field/field.css')).toContain('.ui-control__native:focus-visible { outline: 0; }')
    // What stands outside of the scope names a class of ours, the root with a token, or a keyframe.
    const selectors = [...outside.matchAll(/([^{}]+)\{/g)].flatMap(([, selector]) => selector!.trim().split(',\n')).filter(selector => !/^(@|from|to|$)/.test(selector))
    expect(selectors.filter(selector => !/ui-|^:root/.test(selector))).toEqual([])
  })

  test('list: the nearest piece first, what pieces share last, and the word that was asked for in the answer', async () => {
    const { copy } = project()
    const names = async (word: string): Promise<string[]> => (await copy('list', word)).said.split('\n').map(line => line.split(':')[0]!)
    expect((await names('date'))[0]).toBe('DateField')
    expect(await names('date')).not.toContain('UpdateHint')
    expect((await names('date range'))[0]).toBe('RangePicker')
    expect((await names('modal'))[0]).toBe('Dialog')
    expect((await names('upload'))[0]).toBe('FileUpload')
    expect((await copy('list', 'code editor')).said).toStartWith('no piece for code editor, take a library')
    expect(await names('project')).not.toContain('project-prototype')
    expect(await copy('project-prototype')).toEqual({ code: 1, said: expect.stringContaining('start <look>') })
    expect(await names('')).toContain('look ledger')
    expect(await names('invoices list')).toContain('ListPage')
    expect((await copy('list', 'sundial')).said).toBe('nothing fits "sundial"')
  })

  test('a name that is none, a flag that is none, a dry run', async () => {
    const { copy, has } = project({ 'package.json': '{}' })
    expect(await copy('Dropzone')).toEqual({ code: 1, said: expect.stringContaining('FileUpload') })
    expect((await copy('Carousel')).said).toContain('take Cards in a grid')
    expect(await copy('start')).toEqual({ code: 1, said: expect.stringContaining('looks.md') })
    expect((await copy('--help')).said).toStartWith('Copies pieces')
    expect((await copy('Badge', '--force')).code).toBe(1)
    // A flag that is half written is none: it would copy instead of saying what it would copy.
    expect(await copy('Badge', '--dr')).toEqual({ code: 1, said: expect.stringContaining('unknown: --dr') })
    expect((await copy('Badge', '--dry')).said).toContain('Badge')
    expect(has('src')).toBe(false)
  })
})
