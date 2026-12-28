// Starts a project as `copy.mjs start` does, in both shapes, and runs its own gates in it: types,
// lint, the agent's map, the build. Catches a template that imports what no copy brings, a piece
// that no longer fits the frame, and an example of the guide that does not compile.
// `just template-check`.

import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseChangelogs } from '../ui/changelog'
import { checkout } from './copy'
import { run } from './copy/run'

const root = join(import.meta.dir, '..')
const source = checkout()

async function check(shape: 'prototype' | 'livewire', prepare: (target: string) => Promise<void>): Promise<void> {
  const target = mkdtempSync(join(tmpdir(), `govengers-ui-${shape}-`))
  const gate = (command: string, ...args: string[]): void => {
    const result = spawnSync(command, args, { cwd: target, encoding: 'utf8' })
    if (result.status !== 0) throw new Error(`${shape}: ${command} ${args.join(' ')} failed\n${result.stdout}${result.stderr}`)
  }
  try {
    const said: string[] = []
    if (await run(['start', 'ledger', '--name', 'Check', '--to', target, ...(shape === 'livewire' ? ['--livewire'] : [])], source, line => said.push(line)) !== 0) throw new Error(`${shape}: ${said.join('\n')}`)
    symlinkSync(join(root, 'node_modules'), join(target, 'node_modules'))
    await prepare(target)
    gate('bunx', 'vue-tsc', '--noEmit')
    gate('bun', 'scripts/ui-lint.ts', 'src/ui', 'src/pages')
    gate('bun', 'scripts/app-map.ts')
    gate('bunx', 'vite', 'build', '--logLevel', 'error')
    console.log(`${shape}: type-checks, lints, maps and builds in a fresh project`)
  } finally {
    rmSync(target, { recursive: true, force: true })
  }
}

await Promise.all([
  check('prototype', async target => {
    // The guide's kind of record beside the project's own, and a recipe that is not adapted yet is left out.
    const guide = readFileSync(join(root, 'patterns/working-without-a-backend.md'), 'utf8')
    writeFileSync(join(target, 'src/mock/example.ts'), /```ts\n([\s\S]*?)```/.exec(guide)![1]!)
    if (await run(['FileUpload', 'SearchTable', '--to', target], source, () => undefined) !== 0) throw new Error('prototype: the pieces do not copy')
  }),
  check('livewire', async target => {
    // The declarations a server's generator writes, as the frame names them.
    const { files } = (await source.item('mock-server'))!
    mkdirSync(join(target, 'src/api'))
    for (const name of ['runtime.ts', 'vue.ts']) writeFileSync(join(target, 'src/api', name), files.find(file => file.target.endsWith(`src/api/${name}`))!.content)
    writeFileSync(join(target, 'src/api/api.ts'), readFileSync(join(root, 'scripts/fixtures/api.ts')))
    const changelog = join(target, 'changelog')
    const { lines, errors } = parseChangelogs(Object.fromEntries(readdirSync(changelog).map(name => [`/changelog/${name}`, readFileSync(join(changelog, name), 'utf8')])))
    if (errors.length > 0 || lines.length === 0) throw new Error(`the starter changelog does not parse:\n${errors.join('\n')}`)
  }),
]).catch((error: Error) => { console.error(error.message); process.exit(1) })
