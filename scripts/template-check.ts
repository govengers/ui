// Starts a project as `copy.mjs start` does, in both shapes, and runs its own gates in it: types,
// lint, the agent's map, the build. Catches a template that imports what no copy brings, a piece
// that no longer fits the frame, and an example of a page or of the guide that does not compile.
// `just template-check`.

import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import typescript from 'typescript'
import { parse } from 'vue/compiler-sfc'
import { parseChangelogs } from '../ui/releases'
import { checkout } from './copy'
import { run } from './copy/run'
import { isPiece, readCollection } from './site/collection'
import { exampleCode } from './site/pieces'

const root = join(import.meta.dir, '..')
const source = checkout()

/** The packages a project imports and does not name in its package.json. */
function undeclared(target: string): string[] {
  const { dependencies, devDependencies } = JSON.parse(readFileSync(join(target, 'package.json'), 'utf8')) as Record<'dependencies' | 'devDependencies', Record<string, string>>
  const known = new Set([...Object.keys(dependencies), ...Object.keys(devDependencies)])
  const files = [...new Bun.Glob('{src,scripts}/**/*.{ts,vue}').scanSync(target), 'vite.config.ts']
  const code = (file: string): string => {
    const text = readFileSync(join(target, file), 'utf8')
    if (!file.endsWith('.vue')) return text
    const { script, scriptSetup } = parse(text).descriptor
    return `${script?.content ?? ''}\n${scriptSetup?.content ?? ''}`
  }
  return files.flatMap(file => typescript.preProcessFile(code(file)).importedFiles.map(({ fileName }) => fileName)
    .filter(from => !/^(\.|@\/|node:|bun(:|$)|virtual:)/.test(from))
    .map(from => from.split('/').slice(0, from.startsWith('@') ? 2 : 1).join('/'))
    .filter(name => !known.has(name)).map(name => `${file}: ${name}`))
}

async function check(shape: 'prototype' | 'livewire', prepare: (target: string) => Promise<void>): Promise<void> {
  const target = mkdtempSync(join(tmpdir(), `govengers-ui-${shape}-`))
  const gate = (command: string, ...args: string[]): void => {
    const result = spawnSync(command, args, { cwd: target, encoding: 'utf8' })
    if (result.status !== 0) throw new Error(`${shape}: ${command} ${args.join(' ')} failed\n${result.stdout}${result.stderr}`)
  }
  try {
    const said: string[] = []
    if (await run(['start', 'ledger', '--name', 'Check', '--to', target, ...(shape === 'livewire' ? ['--livewire'] : [])], source, line => said.push(line)) !== 0) throw new Error(`${shape}: ${said.join('\n')}`)
    const missing = undeclared(target)
    if (missing.length > 0) throw new Error(`${shape}: its package.json does not have what the project imports:\n${missing.join('\n')}`)
    // Everything of this repository lies there, more than the project asks for: hence the look at its imports before.
    symlinkSync(join(root, 'node_modules'), join(target, 'node_modules'))
    await prepare(target)
    gate('bunx', 'vue-tsc', '--noEmit')
    if (shape === 'prototype') gate('bunx', 'vue-tsc', '--noEmit', '-p', 'tsconfig.vite.json')
    gate('bun', 'scripts/ui-lint.ts', 'src/ui', 'src/pages')
    gate('bun', 'scripts/contrast.ts')
    gate('bun', 'scripts/app-map.ts')
    gate('bunx', 'vite', 'build', '--logLevel', 'error')
    console.log(`${shape}: type-checks, lints, maps and builds in a fresh project`)
  } finally {
    rmSync(target, { recursive: true, force: true })
  }
}

await Promise.all([
  check('prototype', async target => {
    const copy = async (...words: string[]): Promise<void> => { if (await run([...words, '--to', target], source, () => undefined) !== 0) throw new Error(`prototype: ${words.join(' ')} does not copy`) }
    // Every piece, also under the settings of Vite's own templates: stricter than ours, and without Bun's
    // types, which know more of the language than a browser project asks for.
    await copy(...readCollection(root).cards.filter(card => isPiece(card) && card.tier !== 'page' && card.files.length > 0).map(({ name }) => name))
    writeFileSync(join(target, 'tsconfig.vite.json'), JSON.stringify({
      extends: './tsconfig.json', include: ['src/**/*', 'env.d.ts'], exclude: ['src/examples/GuideToLists.vue'],
      compilerOptions: { types: ['vite/client'], noUnusedLocals: true, noUnusedParameters: true, erasableSyntaxOnly: true, noFallthroughCasesInSwitch: true },
    }))
    // The example on the page of every piece, as somebody pastes it. One over live data stands on the records a new project
    // begins with; where it names others, those of its own application, it is not checked.
    mkdirSync(join(target, 'src/examples'))
    const begins = readFileSync(join(target, 'src/mock/data.ts'), 'utf8')
    writeFileSync(join(target, 'src/mock/first.ts'), begins)
    for (const card of readCollection(root).cards.filter(isPiece)) exampleCode(card).forEach((code, index) => {
      const named = [...code.matchAll(/\b(?:live|calls|uploads|downloads)(?:\.(\w+)|\['(\w+)[\w.]*'\])/g)].map(([, name, table]) => (name ?? table)!)
      if (code.includes("from '@/api/") && !named.every(name => new RegExp(`^ {4}${name}: `, 'm').test(begins))) return
      writeFileSync(join(target, 'src/examples', `${card.name}${index || ''}.vue`), code.replace("from '@/api/api'", "from '@/mock/first'"))
    })
    // The guide's kind of record is what a list page renamed for it asks for, and has no page of its own.
    const guide = readFileSync(join(root, 'patterns/working-without-a-backend.md'), 'utf8')
    writeFileSync(join(target, 'src/mock/data.ts'), /```ts\n([\s\S]*?)```/.exec(guide)![1]!)
    await copy('ListPage', '--as', 'client,clients')
    const list = join(target, 'src/pages/Clients/clients.list.ts')
    writeFileSync(list, readFileSync(list, 'utf8').replace('hasDetail: boolean = true', 'hasDetail: boolean = false'))
    // The guide shows the recipe without what a customer needs: its names are those of the recipe's script.
    const shown = /```vue\n([\s\S]*?)```/.exec(readFileSync(join(root, 'patterns/building-a-list-page.md'), 'utf8'))![1]!.replace(/invoice/g, 'client').replace(/Invoice/g, 'Client')
    const page = readFileSync(join(target, 'src/pages/Clients/ListPage.vue'), 'utf8')
    writeFileSync(join(target, 'src/examples/GuideToLists.vue'), `${page.slice(0, page.indexOf('</script>')).replaceAll("from './", "from '../pages/Clients/").replaceAll("from '../../ui/", "from '../ui/")}</script>\n\n<template>\n${shown}</template>\n`)
    // The form of a page of its own stands in the guide whole.
    const form = /```vue\n([\s\S]*?)```/.exec(readFileSync(join(root, 'patterns/building-a-form.md'), 'utf8'))![1]!
    writeFileSync(join(target, 'src/examples/GuideToForms.vue'), form.replace(/customer/g, 'client').replace(/Customer/g, 'Client'))
    // As livewire's generator writes it: the records and the filters stand in files of their own (scripts/client.ts).
    writeFileSync(join(target, 'src/api/api.ts'), "export { calls, downloads, live, uploads } from '../mock/data'\n")
  }),
  check('livewire', async target => {
    // The declarations a server's generator writes, as the frame names them.
    const { files } = (await source.item('mock-server'))!
    mkdirSync(join(target, 'src/api'))
    for (const name of ['runtime.ts', 'vue.ts']) writeFileSync(join(target, 'src/api', name), files.find(file => file.target.endsWith(`src/api/${name}`))!.content)
    for (const name of ['api.ts', 'types.ts', 'filters.ts']) writeFileSync(join(target, 'src/api', name), readFileSync(join(root, 'scripts/fixtures', name)))
    const changelog = join(target, 'changelog')
    const { lines, errors } = parseChangelogs(Object.fromEntries(readdirSync(changelog).map(name => [`/changelog/${name}`, readFileSync(join(changelog, name), 'utf8')])))
    if (errors.length > 0 || lines.length === 0) throw new Error(`the starter changelog does not parse:\n${errors.join('\n')}`)
  }),
]).catch((error: Error) => { console.error(error.message); process.exit(1) })
