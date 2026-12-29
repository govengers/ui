import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, posix } from 'node:path'
import { Glob } from 'bun'
import { describe, expect, test } from 'bun:test'
import typescript from 'typescript'
import { babelParse, compileScript, parse, registerTS } from 'vue/compiler-sfc'
import { messages } from '../ui/messages'
import { readCards, type Card } from './cards'
import { filesOf, foundation, importsOf, readContract, type Contract } from './contract'
import { forProject, readExamples, source } from './examples'
import { around, table } from './markdown'
import { declared as declaredBy } from './names'

/** As much of a syntax tree as the test reads. */
interface Syntax { type: string; name?: string; value?: Syntax; key?: Syntax; declaration?: Syntax; arguments?: Syntax[]; properties?: Syntax[]; elements?: Syntax[] }

const root = join(import.meta.dir, '..')
const cards = readCards(root)
const pieces = cards.filter(({ tier }) => tier !== 'pattern')
const read = (path: string): string => readFileSync(join(root, path), 'utf8')
const contracts = pieces.map(card => readContract(root, card, cards))
const contract = (name: string): Contract => contracts.find(each => each.name === name)!

test('what is on its way out takes no press: every TransitionGroup says what happens before one leaves (D193)', () => {
  const files = ['ui', 'pages', 'demo/src'].flatMap(folder => [...new Glob('**/*.vue').scanSync(join(root, folder))].map(file => `${folder}/${file}`))
  const groups = files.flatMap(file => [...read(file).matchAll(/<TransitionGroup\b(?:"[^"]*"|[^">])*>/g)].map(([tag]) => ({ file, tag })))
  expect(groups.length).toBeGreaterThan(15)
  // One that goes at once has no way out.
  expect(groups.filter(({ tag }) => !/@before-leave=|@leave="\(_\w*, done\) => done\(\)"/.test(tag)).map(({ file }) => file)).toEqual([])
})

describe('three real cards', () => {
  test('Button: props a control can be made for, what is copied and in which order', () => {
    const button = contract('Button')
    expect(button.props.find(({ name }) => name === 'variant')).toMatchObject({ type: 'primary | secondary | ghost | danger | danger-quiet', kind: 'enum', values: ['primary', 'secondary', 'ghost', 'danger', 'danger-quiet'], default: 'secondary', required: false })
    expect(button.props.find(({ name }) => name === 'loading')).toMatchObject({ kind: 'boolean', default: 'false' })
    expect(button.props.find(({ name }) => name === 'to')).toMatchObject({ kind: 'other', required: false })
    expect(button.props.find(({ name }) => name === 'to')).not.toHaveProperty('default')
    expect(button.slots.map(({ name }) => name)).toContain('icon')
    expect(button.instead.flatMap(({ pieces }) => pieces)).toContain('Menu')
    expect(button.files[0]).toBe('ui/Button/Button.vue')
    // Each behind what it needs.
    expect(button.order.filter(name => ['Button', 'Icon', 'Kbd', 'Tooltip'].includes(name))).toEqual(['Icon', 'Kbd', 'Tooltip', 'Button'])
    expect(button.packages).toEqual(expect.arrayContaining(['vue', 'vue-router']))
    expect(button.tokens).toContain('--ui-primary')
    expect(button.examples.length).toBeGreaterThan(1)
    expect(source(button.examples[0]!)).toContain("import Button from '@/ui/Button/Button.vue'")
  })

  test('Combobox: events with payloads, keys in both states, texts in two languages', () => {
    const combobox = contract('Combobox')
    expect(combobox.events.map(({ name }) => name)).toEqual(['update:modelValue', 'select'])
    expect(combobox.events[1]!.payload).toBe('ListOption')
    expect(combobox.keys.find(({ keys }) => keys === 'Enter')!.does).toStartWith('List closed: submits the form. List open: chooses the active option')
    // A cell that stays empty is not begun: "In the text: . On a token: goes on".
    expect(contract('TokenField').keys.find(({ keys }) => keys === 'a letter')!.does).toBe('On a token: goes on in the text')
    expect(combobox.props.find(({ name }) => name === 'modelValue')).toMatchObject({ type: 'string | number | null', kind: 'other', default: 'null' })
    expect(combobox.messages.find(({ key }) => key === 'ui.clear')).toEqual({ key: 'ui.clear', en: 'Clear', de: 'Leeren' })
    // One that the code puts together stands on the card, and a copy brings it.
    const range = readContract(root, cards.find(({ name }) => name === 'RangePicker')!, cards).messages.map(({ key }) => key)
    for (const key of ['lastMinutes', 'lastHours', 'lastDays', 'lastWeeks', 'agoHours', 'thisQuarter', 'compareYear']) expect(range).toContain(`ui.${key}`)
    // "`ui.a` to `ui.z`" names two keys and means more: a copy would lack those between them.
    expect(cards.filter(({ path }) => /`ui\.\w+` to `ui\./.test(read(path))).map(({ name }) => name)).toEqual([])
    expect(combobox.when.length).toBeGreaterThan(0)
    expect(combobox.gotchas.length).toBeGreaterThan(3)
  })

  test('Markdown: two components in one folder, packages of their own', () => {
    const markdown = contract('Markdown')
    expect(markdown.props.find(({ of, name }) => of === 'MarkdownView' && name === 'source')).toMatchObject({ kind: 'string', required: true })
    expect(markdown.props.find(({ of, name }) => of === 'MarkdownEditor' && name === 'modelValue')).toBeDefined()
    expect(markdown.packages).toEqual(expect.arrayContaining(['dompurify', 'marked']))
    expect(markdown.livewire).toBe(true)
  })

  test('the texts whose key is put together are among those a piece says', () => {
    const said = (name: string): string[] => contract(name).messages.map(({ key }) => key)
    expect(said('Table')).toEqual(expect.arrayContaining(['ui.oldestFirst', 'ui.largestFirst']))
    expect(said('AgentDock')).toContain('ui.running')
    expect(said('FeedbackCapture')).toContain('ui.severityHigh')
    expect(said('RangePicker')).toEqual(expect.arrayContaining(['ui.agoDays', 'ui.lastWeeks', 'ui.thisMonth', 'ui.compareYear']))
  })
})

describe('examples', () => {
  test('a demo calls nothing for its page that no example carries: whoever takes one would miss it without a word', () => {
    const calls = (script: string): string[] => [...script.matchAll(/^(?:use[A-Z]\w*|provide)\([^\n]*/gm)].map(([line]) => line)
    const lost = contracts.flatMap(({ name, examples }) => {
      const demo = ['ui', 'ui/blocks', 'pages'].map(place => join(root, place, name, `${name}.demo.vue`)).find(existsSync) ?? join(root, 'ui', `${name}.demo.vue`)
      if (!existsSync(demo)) return []
      const carried = examples.flatMap(({ script }) => calls(script))
      return calls(readFileSync(demo, 'utf8').split('</script>')[0]!).filter(line => !carried.includes(line)).map(line => `${name}: ${line.slice(0, 80)}`)
    })
    expect(lost).toEqual([])
  })
  const demo = `<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import Button from './Button.vue'
import Menu, { type MenuItem } from '../Menu/Menu.vue'
import { live } from '@/fake/api'

// Two invoices are due.
const due = ref(2)
const items: MenuItem[] = [{ label: 'Send', run: send }]
function send() { due.value -= 1 }
const menu = ref()
onMounted(() => menu.value?.toggle())
const other = ref(0)
watch([other, due], () => {})
</script>

<template>
  <section>
    <h2>Sending an invoice ({{ due }})</h2>
    <div class="row">
      <Button @click="send">{{ 'other' }} {{ due }}</Button>
    </div>
  </section>
  <section><h2>More actions</h2><Menu ref="menu" :items /></section>
</template>

<style scoped>
.row { display: flex; }
.other { color: red; }
@media (width < 40rem) {
  .row { display: block; }
}
</style>
`
  const [first, second] = readExamples(demo, 'ui/Button/Button.demo.vue')

  test('what an application does once comes along, or no example of a page starts', () => {
    const page = contract('MosaicDashboard')
    expect(page.examples.length).toBeGreaterThan(2)
    for (const { script } of page.examples) for (const part of ["import { provideUndo } from '@/ui/undo'", '\nprovideUndo()']) expect(script).toContain(part)
  })
  test('what changes something that is shown comes along with what it needs: the bar of the demo moves in the example', () => {
    const { script } = contract('ProgressBar').examples[0]!
    expect(script).toStartWith("import { onBeforeUnmount, onMounted, ref } from 'vue'\n")
    for (const part of ['\nlet timer', '\nonMounted(() => { timer = setInterval(', '\nonBeforeUnmount(() => clearInterval(timer))']) expect(script).toContain(part)
    // Not where it changes something of another section.
    expect(readExamples(`<script setup lang="ts">\nimport { ref, watch } from 'vue'\nconst one = ref(1)\nconst two = ref(2)\nwatch(two, () => { two.value++ })\n</script>\n<template><section><h2>A</h2>{{ one }}</section></template>`, 'ui/A/A.demo.vue')[0]!.script).toBe("import { ref } from 'vue'\n\nconst one = ref(1)")
  })
  test('each section comes with the script and the style it needs, and no more', () => {
    expect(source(first!)).toBe(`<script setup lang="ts">
import { ref } from 'vue'
import Button from '@/ui/Button/Button.vue'

// Two invoices are due.
const due = ref(2)
function send() { due.value -= 1 }
</script>

<template>
  <div class="row">
    <Button @click="send">{{ 'other' }} {{ due }}</Button>
  </div>
</template>

<style scoped>
.row { display: flex; }
@media (width < 40rem) {
  .row { display: block; }
}
</style>
`)
    expect(first!.title).toBe('Sending an invoice')
  })

  test('a template ref brings what works on it, a shorthand its value, a type its import', () => {
    expect(second!.script).toBe(`import { onMounted, ref } from 'vue'
import Menu, { type MenuItem } from '@/ui/Menu/Menu.vue'

// Two invoices are due.
const due = ref(2)
const items: MenuItem[] = [{ label: 'Send', run: send }]
function send() { due.value -= 1 }
const menu = ref()
onMounted(() => menu.value?.toggle())`)
  })

  test('an example keeps the import of a tag written with a dash', () => {
    const [example] = readExamples(`<script setup lang="ts">\nimport SaveButton from '../SaveButton/SaveButton.vue'\nimport Icon from '../Icon/Icon.vue'\n</script>\n<template><section><h2>A</h2><save-button /></section></template>`, 'ui/A/A.demo.vue')
    expect(example!.script).toBe("import SaveButton from '@/ui/SaveButton/SaveButton.vue'")
  })

  test('a table in a code fence is an example, not the table of the section', () => {
    const text = 'As in\n\n```md\n| Prop | Type |\n| --- | --- |\n| fake | x |\n```\n\n| Prop | Type |\n| --- | --- |\n| real | y |\n\nAnd more.'
    expect(table(text)).toEqual([{ Prop: 'real', Type: 'y' }])
    expect(around(text)).toEqual({ before: expect.stringContaining('| fake | x |'), after: 'And more.' })
    expect([table('No table.'), around('No table.')]).toEqual([[], { before: 'No table.', after: '' }])
  })

  test('a class of the section stays around the example, with its rule', () => {
    const [example] = readExamples('<template><section class="stack">\n  <h2>A</h2>\n  <p>one</p>\n  <p>two</p>\n</section></template>\n<style scoped>\n.stack { gap: 1rem; }\n.row { gap: 2rem; }\n</style>', 'ui/A/A.demo.vue')
    expect(example).toMatchObject({ template: '<div class="stack">\n  <p>one</p>\n  <p>two</p>\n</div>', style: '.stack { gap: 1rem; }' })
  })

  test('a rule of an element comes along with the example that has it', () => {
    const [bar, plain] = readExamples('<template><section><h2>A</h2><p><span>31%</span></p></section><section><h2>B</h2><ul /></section></template>\n<style scoped>\np { display: flex; }\np > em:first-child { font-style: normal; }\nsection > * { margin: 0; }\n</style>', 'ui/A/A.demo.vue')
    expect([bar!.style, plain!.style]).toEqual(['p { display: flex; }', ''])
  })

  test('no demo lays its parts out by their place in the section: the example is cut out without it, and they stand against each other', () => {
    const demos = [...new Glob('{ui,pages}/**/*.demo.vue').scanSync(root)]
    expect(demos.length).toBeGreaterThan(100)
    expect(demos.filter(file => /(?:^|[{},])\s*section\b[^{}]*\{/.test(read(file).split('<style').slice(1).join('').replace(/^[^>]*>|\/\*[\s\S]*?\*\//g, '')))).toEqual([])
  })

  test('the two slashes of an address in a string begin no comment', () => {
    const [example] = readExamples(`<script setup lang="ts">\nclass Silent {}\nconst socket = open({ url: 'ws://app.example', WebSocket: Silent })\n</script>\n<template><section><h2>A</h2><p>{{ socket }}</p></section></template>`, 'ui/A/A.demo.vue')
    expect(example!.script).toContain('class Silent {}')
  })

  test('what every example stands on comes along, a call on an element only where that is', () => {
    const [form, list] = readExamples(`<script setup lang="ts">\nimport { useTemplateRef } from 'vue'\nimport { provideUndo } from '../undo'\nimport { useKept } from './kept'\nprovideUndo()\nuseKept(useTemplateRef<HTMLElement>('form'))\n</script>\n<template><section><h2>A</h2><form ref="form" /></section><section><h2>B</h2><ul /></section></template>`, 'ui/A/A.demo.vue')
    expect(list!.script).toBe("import { provideUndo } from '@/ui/undo'\n\nprovideUndo()")
    expect(form!.script).toContain("useKept(useTemplateRef<HTMLElement>('form'))")
  })
  test('what sets something up and is named by no markup comes with the first example: a sheet of shortcuts has its shortcuts', () => {
    for (const name of ['ShortcutSheet', 'shortcuts', 'Kbd', 'ActionBar']) expect(contract(name).examples[0]!.script, name).toMatch(/^useShortcuts\(/m)
    // Words for the example that has none of its own are not for the first.
    expect(contract('Directory').examples[0]!.script).not.toContain('useI18n')
  })
  test('what an example waits for comes along, whatever kind of statement does it: a list that is drawn once the address is set is drawn', () => {
    for (const { title, script } of contract('ListPage').examples) expect(script, title).toContain('\nif (!ready.value) void router.replace(')
    const [list, other] = readExamples(`<script setup lang="ts">\nimport { ref } from 'vue'\nconst ready = ref(false)\nconst rows = ref([1])\nif (!ready.value) load().then(() => (ready.value = true))\n</script>\n<template><section><h2>A</h2><ul v-if="ready" /></section><section><h2>B</h2>{{ rows }}</section></template>`, 'ui/A/A.demo.vue')
    expect([list!.script, other!.script].map(script => script.includes('load()'))).toEqual([true, false])
  })
  test('texts of its own come with the example that names them, or one reads their keys', () => {
    expect(contract('Directory').examples.map(({ script }) => script.includes('useI18n({'))).toEqual([false, true, false, false, false])
  })
  test('what is done to an element of an example brings what it takes, an answer of the server the call that asks for it', () => {
    // Uploads to try again, one that is refused.
    expect(contract('FileUpload').examples.find(({ title }) => title === 'Retry failed uploads')!.script).toContain('\nonMounted(() => broken.value?.add([blank(')
    expect(contract('WorkflowStatus').examples.map(({ script }) => script.includes('\nprovide(livePairKey, '))).toEqual([true, false, true, false])
  })
  test('what hears the window comes with the example that shows what it heard: a link in it is followed', () => {
    const hears = (name: string): boolean[] => contract(name).examples.map(({ script }) => script.includes("window.addEventListener('hashchange', arrive)") && script.includes("window.removeEventListener('hashchange', arrive)"))
    expect(hears('HoverCard')).toEqual([false, true])
    expect(hears('Menu')).toEqual([false, false, true])
    expect(hears('LoginForm')).toEqual([true, true, false])
  })
  test('one that drives the fake server says so', () => {
    const [example] = readExamples(`<script setup lang="ts">\nimport { engine } from '@/fake/live'\n</script>\n<template><section><h2>A</h2><button @click="engine.store.tick()">Change</button></section></template>`, 'ui/A/A.demo.vue')
    expect(example!.demoOnly).toBe(true)
    // The descriptors are the generated client's in a project.
    expect(readExamples(demo.replace('<Menu ref', '<p>{{ live }}</p><Menu ref'), 'ui/Button/Button.demo.vue')[1]).toMatchObject({ demoOnly: false, script: expect.stringContaining("import { live } from '@/api/api'") })
  })

  test('a section takes the names it uses: not a key, a loop variable or a tag of the same name, and of a pattern only its own', () => {
    const [first] = readExamples(`<script setup lang="ts">
import { ref } from 'vue'
import { useSubmit } from '@/ui/submit'
import photo from '@/pictures/yard-before.webp'
const rows = ref(3)
const form = ref('another section')
const { errors, busy, clear } = useSubmit(async () => {})
const read = (result: { rows: number }) => { const { rows: all } = result; return all }
const row = ref('another section')
</script>
<template><div><section><h2>One</h2><form><p v-for="row in [1]" :key="row">{{ read({ rows: row }) }} {{ busy }}</p><img :src="photo" /></form></section></div></template>`, 'ui/X/X.md')
    expect(first!.script).toBe(`import { useSubmit } from '@/ui/submit'
import photo from '@/pictures/yard-before.webp'

const { busy } = useSubmit(async () => {})
const read = (result: { rows: number }) => { const { rows: all } = result; return all }`)
    expect(forProject(first!).script).toContain("const photo = '/yard-before.webp' // a picture of your own, in public/")
  })

  test('an example with what only this site has is to look at; a card says its usual call behind what to load', () => {
    expect(contract('FileUpload').examples.some(({ script, demoOnly }) => script.includes("'@/papers/") && demoOnly)).toBe(true)
    expect(contract('Button').examples[0]!.demoOnly).toBe(false)
    expect(contract('EmptyState').usual).toContain('```vue')
    expect(contract('Button').usual).toBe('')
  })

  test('every example of every demo compiles alone: no name of the demo is missing in it', () => {
    const problems = contracts.flatMap(({ name, examples }) => examples.flatMap(example => {
      // One without a script of its own may still name a component that nobody imports.
      const { descriptor, errors } = parse(source(example.script === '' ? { ...example, script: ';' } : example), { filename: join(root, `${name}.vue`) })
      if (errors.length > 0) return [`${name}, "${example.title}": ${errors[0]!.message}`]
      const { content } = compileScript(descriptor, { id: 'x', inlineTemplate: true })
      const missing = [...content.matchAll(/_ctx\.(\w+)|_resolveComponent\("(\w+)"\)/g)].map(([, name, component]) => name ?? component!)
      return missing.length > 0 ? [`${name}, "${example.title}" does not declare ${[...new Set(missing)].join(', ')}`] : []
    }))
    expect(problems).toEqual([])
  })

  test('nor is a name missing in the script of an example, nor there without a use: TypeScript itself reads each, its template compiled in', () => {
    const examples = contracts.flatMap(({ name, examples: all }) => all.filter(({ script }) => script !== '').map(example => {
      const { descriptor } = parse(source(example), { filename: join(root, `${name}.vue`) })
      return { of: `${name}, "${example.title}"`, alone: example.script, whole: compileScript(descriptor, { id: 'x', inlineTemplate: true }).content }
    }))
    // Vue lifts types out of the function it makes, away from what they are the type of: a missing name shows in the script alone.
    const texts = new Map(examples.flatMap(({ alone, whole }, index) => [[`/alone/${index}.ts`, `${alone}\nexport {}`], [`/whole/${index}.ts`, whole]]))
    const program = typescript.createProgram([...texts.keys()], { noLib: true, noResolve: true, noUnusedLocals: true, types: [], target: typescript.ScriptTarget.ESNext, module: typescript.ModuleKind.ESNext }, {
      getSourceFile: (path, target) => (texts.has(path) ? typescript.createSourceFile(path, texts.get(path)!, target, true) : undefined),
      fileExists: path => texts.has(path), readFile: path => texts.get(path), getDefaultLibFileName: () => 'lib.d.ts', writeFile: () => undefined, getCurrentDirectory: () => '/', getCanonicalFileName: path => path, useCaseSensitiveFileNames: () => true, getNewLine: () => '\n',
    })
    const [missing, unused] = [[2304, 2552, 18004], [6133, 6192, 6196, 6198]]
    // Without the library `Object` is unknown as well: only what the demos themselves import or declare counts as missing.
    const names = new Set(pieces.map(({ path }) => join(root, path.replace(/\.md$/, '.demo.vue'))).filter(existsSync).flatMap(demo =>
      babelParse(parse(readFileSync(demo, 'utf8')).descriptor.scriptSetup?.content ?? '', { sourceType: 'module', plugins: ['typescript'] }).program.body.flatMap(node =>
        (node.type === 'ImportDeclaration' ? node.specifiers.map(({ local }) => local.name) : declaredBy(node)))))
    const problems = [...texts.keys()].flatMap(path => program.getSemanticDiagnostics(program.getSourceFile(path)).flatMap(({ code, messageText, start, length }) => {
      const text = texts.get(path)!
      const at = text.slice(start, start! + length!)
      // A variable that is set here and read in another section of the demo stays.
      const set = text.slice(0, start).endsWith('let ')
      return (path.startsWith('/alone') ? missing.includes(code) && names.has(at) : unused.includes(code) && !set) ? [`${examples[Number(/\d+/.exec(path)![0])]!.of}: ${typescript.flattenDiagnosticMessageText(messageText, ' ')}`] : []
    }))
    expect(problems).toEqual([])
  }, 30_000)
})

describe('card and code', () => {
  registerTS(() => typescript)
  const files = { fileExists: existsSync, readFile: (path: string) => readFileSync(path.startsWith('@/') ? join(root, 'demo/src', path.slice(2)) : path, 'utf8'), realpath: (path: string) => path }
  const owners = new Map(pieces.flatMap(card => filesOf(root, card).map(file => [file, card.name] as const)))

  /** What the .vue file itself declares: props, events and slots by name, read from the options the compiler makes of it. */
  function declared({ component: path }: Pick<Card, 'component'>): { props: string[]; models: string[]; events: string[]; slots: string[]; usual: Map<string, string> } {
    const { descriptor } = parse(read(path!), { filename: join(root, path!) })
    const slots = [...(descriptor.template?.content ?? '').matchAll(/<slot\b([^>]*)>/g)].flatMap(([, attributes]) => (/\s:name=|\sv-bind:name=/.test(attributes!) ? [] : [/\sname="([^"]+)"/.exec(attributes!)?.[1] ?? 'default']))
    if (!descriptor.scriptSetup) return { props: [], models: [], events: [], slots, usual: new Map() }
    const { program } = babelParse(compileScript(descriptor, { id: 'x', fs: files }).content, { sourceType: 'module', plugins: ['typescript'] })
    const options = JSON.parse(JSON.stringify(program.body.find(({ type }) => type === 'ExportDefaultDeclaration'))) as Syntax
    const component = options.declaration!.arguments?.[0] ?? options.declaration!
    const names = (option: string): string[] => {
      const value = component.properties!.find(({ key }) => key?.name === option)?.value
      return (value?.type === 'CallExpression' ? value.arguments! : value ? [value] : []).flatMap(part => part.elements?.map(({ value }) => String(value)) ?? part.properties?.map(({ key }) => key!.name ?? String(key!.value)) ?? [])
    }
    const all = names('props')
    // The defaults that are a plain word, number or yes and no: `{ type: String, default: 'md' }`.
    const given = component.properties!.find(({ key }) => key?.name === 'props')?.value
    const usual = new Map((given?.type === 'CallExpression' ? given.arguments! : given ? [given] : []).flatMap(part => part.properties ?? []).flatMap(({ key, value }) => {
      const said = value?.properties?.find(each => each.key?.name === 'default')?.value
      return said && /^(String|Numeric|Boolean)Literal$/.test(said.type) ? [[key!.name ?? String(key!.value), String(said.value)] as const] : []
    }))
    const modifiers = (model: string): string => (model === 'modelValue' ? 'modelModifiers' : `${model}Modifiers`)
    const models = all.filter(name => all.includes(modifiers(name)))
    const props = all.filter(name => !models.some(model => name === model || name === modifiers(model)))
    // A listener declared as a prop is an event to its user.
    const listeners = props.filter(name => /^on[A-Z]/.test(name)).map(name => name.slice(2).replace(/[A-Z]/g, (letter, index: number) => `${index > 0 ? '-' : ''}${letter.toLowerCase()}`))
    return { props: props.filter(name => !/^on[A-Z]/.test(name)), models, events: [...names('emits').filter(name => !models.some(model => name === `update:${model}`)), ...listeners], slots, usual }
  }

  /** The components a card has tables for: the one it is named after, and the others of its folder. */
  const described = contracts.flatMap(card => [...new Set([...card.component ? [card.name] : [], ...[...card.props, ...card.events, ...card.slots].flatMap(({ of }) => of ?? [])])]
    .map(name => ({ card, name, component: name === card.name ? card.component : card.files.find(file => file.endsWith(`/${name}.vue`)) })))

  test('the card names every prop, event and slot of each of its components, and none that is gone', () => {
    expect(described.map(({ name }) => name)).toEqual(expect.arrayContaining(['Button', 'MarkdownView', 'MarkdownEditor', 'OptionPanel']))
    const problems = described.flatMap(({ card, name: owner, component }) => {
      if (!component) return [`${card.path}: ${owner} is no component of it`]
      const code = declared({ component })
      const own = <Said extends { of?: string }>(said: readonly Said[]): Said[] => said.filter(({ of = card.name }) => of === owner)
      const props = own(card.props)
      const events = own(card.events).map(({ name }) => name)
      const slots = own(card.slots).map(({ name }) => name).filter(name => !name.includes('<'))
      const lacks = (part: string, wanted: string[], said: string[]): string[] => [...new Set(wanted)].filter(name => !said.includes(name)).map(name => `${card.path}: ${part} of ${owner} lack ${name}, which the code has`)
      const extra = (part: string, said: string[], real: string[]): string[] => said.filter(name => !real.includes(name)).map(name => `${card.path}: ${part} of ${owner} name ${name}, which the code does not have`)
      return [
        ...lacks('props', code.props, props.map(({ name }) => name)),
        // A v-model stands among the props or as its event.
        ...lacks('props', code.models.filter(name => !events.includes(`update:${name}`)), props.map(({ name }) => name)),
        ...extra('props', props.filter(({ type }) => !type.startsWith('native')).map(({ name }) => name), [...code.props, ...code.models]),
        ...lacks('events', code.events, events),
        ...extra('events', events, [...code.events, ...code.models.map(name => `update:${name}`)]),
        ...lacks('slots', code.slots, slots),
        ...extra('slots', slots, code.slots),
        ...props.flatMap(({ name, default: said, required }) => {
          const real = code.usual.get(name)
          if (real === undefined) return []
          if (required) return [`${card.path}: ${name} of ${owner} is required on the card and has the default ${real}`]
          // "`6`, `sm` 2", or two props in one row: it is among what stands there.
          return said === undefined || [said, ...said.split(/[,;:]? /)].some(part => part.replace(/['"`]/g, '') === real) ? [] : [`${card.path}: ${name} of ${owner} is ${real} in the code and ${said} on the card`]
        }),
      ]
    })
    expect(problems).toEqual([])
  })

  test('every event says when it comes', () => {
    expect(contracts.flatMap(card => card.events.filter(({ when }) => when === '').map(({ name }) => `${card.path}: ${name}`))).toEqual([])
  })

  test('a component beside it that others use as well is named, and one with a heading of its own has each prop, event and slot there, and none that is gone', () => {
    const named = new Set(described.map(({ component }) => component))
    const taken = new Set(['ui', 'pages', 'demo/src', 'templates'].flatMap(folder => [...new Glob('**/*.{vue,ts}').scanSync(join(root, folder))].map(file => posix.join(folder, file)).flatMap(file =>
      importsOf(read(file)).flatMap(from => (from.startsWith('.') ? posix.join(dirname(file), from) : /^@\/(ui|pages)\//.test(from) ? from.slice(2) : [])).filter(path => dirname(path) !== dirname(file)))))
    const beside = contracts.flatMap(card => card.files.filter(file => file.endsWith('.vue') && taken.has(file) && !named.has(file)).map(component => ({ card, component, name: posix.basename(component, '.vue') })))
    expect(beside.map(({ name }) => name)).toEqual(expect.arrayContaining(['ContextMenu', 'PaneHead']))
    expect(beside.flatMap(({ card, component, name: owner }) => {
      const said = new RegExp(`\\n### \`?${owner}\`?[^\\n]*\\n([\\s\\S]*?)(?=\\n###? |$)`).exec(read(card.path))?.[1]
      // A part of another piece has its line in the table of files; what a page uses, a heading or a sentence.
      if (said === undefined) return read(card.path).includes(owner) ? [] : [`${card.path}: ${owner} is used outside and the card does not name it`]
      const code = declared({ component })
      const names = new Set([...said.matchAll(/`([^`]+)`/g)].flatMap(([, name]) => name!.match(/[\w:-]+/g) ?? []))
      const rows = [...said.matchAll(/^\| (`[^|]+) \|/gm)].flatMap(([, cell]) => [...cell!.matchAll(/`([\w-]+)`/g)].map(([, name]) => name!))
      return [
        ...[...[...code.props, ...code.models].filter(name => !rows.includes(name)), ...code.events.filter(name => !names.has(name))].map(name => `${card.path}: ${owner} lacks ${name}, which the code has`),
        ...(code.slots.length > 0 && !/\bslots?\b/i.test(said) ? [`${card.path}: ${owner} says nothing of its slot`] : []),
        ...rows.filter(name => !code.props.includes(name) && !code.models.includes(name)).map(name => `${card.path}: ${owner} names ${name}, which the code does not have`),
      ]
    })).toEqual([])
  })

  test('every text the code asks for is one there is, in the pieces, the pages, the templates and the demo', () => {
    const known = Object.keys(messages.en.ui)
    // Every key in quotes, also behind a question or in a list that a `t()` reads later. Two are names of what the browser keeps.
    const kept = ['nav', 'dockWidth']
    const asked = ['ui', 'pages', 'templates', 'demo/src'].flatMap(folder => [...new Glob('**/*.{vue,ts}').scanSync(join(root, folder))].filter(file => !/\.test\.ts$/.test(file)).flatMap(file =>
      [...read(join(folder, file)).matchAll(/(['"`])ui\.(\w+)(\1|\$\{)/g)].map(([, , key, end]) => ({ file: join(folder, file), key: key!, begins: end === '${' }))))
    expect(asked.filter(({ key, begins }) => !kept.includes(key) && !known.some(name => (begins ? name.startsWith(key) : name === key)))).toEqual([])
  })

  test('uses names every piece whose files the code imports, so a copy is complete', () => {
    const problems = contracts.flatMap(card => card.files.flatMap(file => importsOf(read(file)).filter(from => from.startsWith('.')).flatMap(from => {
      const path = posix.join(dirname(file), from)
      const found = [path, `${path}.ts`].find(each => owners.has(each) || (foundation as readonly string[]).includes(each))
      if (!found) return [`${file}: ${from} belongs to no piece`]
      const owner = owners.get(found)
      return owner && owner !== card.name && !card.uses.includes(owner) ? [`${card.path}: uses lacks ${owner}, which ${file} imports`] : []
    })))
    expect([...new Set(problems)]).toEqual([])
  })

  test('a page of its own says its route, and what takes the place of the first page keeps the name the frame leads to', () => {
    const routes = cards.filter(({ tier }) => tier === 'page').map(({ name, path }) => ({ name, route: /\{ path: '([^']+)', name: '([^']+)'/.exec(read(path)) }))
    // The routes of the sign-in stand in the project's own router.ts.
    expect(routes.filter(({ route }) => !route).map(({ name }) => name)).toEqual(['LoginPage'])
    for (const { name, route } of routes) if (route?.[1] === '/') expect(`${name}: ${route[2]}`).toBe(`${name}: home`)
  })

  test('a text key the code puts together is on the card, every one it can become', () => {
    const texts = Object.keys(messages.en.ui)
    const lacks = contracts.flatMap(({ name, files, messages: has }) => [...new Set([...files.flatMap(path => /\.(vue|ts)$/.test(path) ? [...read(path).matchAll(/`ui\.(\w+)\$\{/g)] : []).map(([, begin]) => begin!)])]
      .flatMap(begin => texts.filter(key => key.startsWith(begin) && /^[A-Z]/.test(key.slice(begin.length)) && !has.some(text => text.key === `ui.${key}`)).map(key => `${name}: ui.${key}`)))
    expect(lacks).toEqual([])
  })

  test('a word beside a quote is no package: what the code imports from npm is what this repository installs', () => {
    const { dependencies } = JSON.parse(read('package.json')) as { dependencies: Record<string, string> }
    expect(contracts.flatMap(({ name, packages }) => packages.filter(each => !(each in dependencies)).map(each => `${name}: "${each}"`))).toEqual([])
    expect(importsOf(`import a from 'a'\nimport 'b'\nconst c = import('c')\nconst d = ['import', 'd']\nconst e = { import: 'e' }`)).toEqual(['a', 'b', 'c'])
    expect(importsOf('const a = () => import(`../Icon/Icon.vue`)\nconst b = import(/* @vite-ignore */ "b")\n// what comes from `Button`, and import(`${name}`)')).toEqual(['../Icon/Icon.vue', 'b'])
    expect(importsOf(`<style scoped src='../A/a.css'></style><script src="./b.ts"></script>`)).toEqual(['../A/a.css', './b.ts'])
  })

  test('the order holds every used piece before the piece that uses it', () => {
    for (const { order } of contracts) for (const [index, name] of order.entries()) for (const used of pieces.find(card => card.name === name)!.uses) expect(order.slice(0, index)).toContain(used)
  })
})
