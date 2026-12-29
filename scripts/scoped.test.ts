// Scoped styles that apply to nothing: where a selector ends in `:is(...)` or `:where(...)`, Vue puts the scope on the
// part before it. When that part belongs to another component the rule is dead, and nothing says so.
import { expect, test } from 'bun:test'
import { Glob } from 'bun'
import { dirname, join } from 'node:path'
import { compileStyle, parse } from 'vue/compiler-sfc'

const root = join(import.meta.dir, '..')

/** The parts that carry the scope before a last `:is(...)`, with a class this component does not have. */
function foreign(css: string, own: string): string[] {
  const { code } = compileStyle({ source: css.replace(/\/\*[\s\S]*?\*\//g, ''), filename: 'own.vue', id: 'data-v-own', scoped: true })
  const has = (name: string): boolean => new RegExp(`(^|[^\\w-])${name}($|[^\\w-])`).test(own)
  return [...code.matchAll(/([^\s{},>+~();]*)\[data-v-own\](?=[^{},]*\s:(?:is|where)\()/g)].map(([, part]) => part!)
    .filter(part => [...part.matchAll(/\.([\w-]+)/g)].some(([, name]) => !has(name!)))
}

test('sees the scope on a part of another component, and not on one of its own', () => {
  expect(foreign('.frame[data-on] :is(.row, .foot) { color: red; }', '<tr class="row">')).toEqual(['.frame[data-on]'])
  expect(foreign('.frame[data-on] .row, .foot :is(a, button) { color: red; }', '<tr class="row"><p class="foot">')).toEqual([])
})

test('no scoped rule has its scope on a part of another component', async () => {
  const dead: string[] = []
  for (const dir of ['ui', 'pages', 'demo/src']) for (const file of new Glob('**/*.vue').scanSync(join(root, dir))) {
    const path = join(root, dir, file)
    const { descriptor: { template, script, scriptSetup, styles } } = parse(await Bun.file(path).text())
    // A word in a comment is no class.
    const own = [template, script, scriptSetup].map(block => block?.content ?? '').join('\n').replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|(?<=^|\s)\/\/.*/gm, '')
    for (const style of styles) if (style.scoped) {
      const css = style.src ? await Bun.file(join(dirname(path), style.src)).text() : style.content
      if (/\s:(is|where)\(/.test(css)) dead.push(...foreign(css, own).map(part => `${dir}/${file}: ${part}`))
    }
  }
  expect(dead).toEqual([])
}, 30_000)
