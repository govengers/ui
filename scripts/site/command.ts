// copy.mjs: the copy command as one plain JavaScript file that node, bun and deno run and that
// somebody can read before running it. The modules of scripts/copy one after the other, without
// their types, then a source that fetches the items from this site.

import ts from 'typescript'
import { home, repository } from '../../demo/src/site/files/prompts'
import { read, type Collection } from './collection'

const modules = ['merge', 'project', 'run']

const site = `
// Where the files come from: this site, or another copy of it (--from http://127.0.0.1:4173/ui/).
const at = process.argv.indexOf('--from')
const published = '${home}'
const home = at > 0 ? process.argv[at + 1].replace(/\\/?$/, '/') : published

async function get(address) {
  const answer = await fetch(address)
  if (!answer.ok && answer.status !== 404) throw new Error(\`\${address} answered \${answer.status}\`)
  return answer.ok ? answer : undefined
}

const source = {
  home,
  item: async name => /^[\\w-]+$/.test(name) ? (await get(\`\${home}r/\${name}.json\`))?.json() : undefined,
  known: async () => {
    const { items, meta: { missing } } = await (await get(\`\${home}r/registry.json\`)).json()
    return { items: items.map(({ name, description, categories, meta }) => ({ name, description, words: meta.intent, group: categories[0] })), missing }
  },
  bytes: async address => {
    const answer = await get(address.replace(published, home))
    if (!answer) throw new Error(\`\${address.replace(published, home)} is not there\`)
    return new Uint8Array(await answer.arrayBuffer())
  },
  was: (commit, path) => fetch(\`${repository.replace('github.com', 'raw.githubusercontent.com')}/\${commit}/\${path}\`).then(answer => answer.ok ? answer.text() : undefined, () => undefined),
}

try { process.exitCode = await run(process.argv.slice(2), source) }
catch (error) { console.error(\`copy.mjs: \${error.message}\`); process.exitCode = 1 }
`

export function copyCommand(collection: Collection): string {
  const imports = new Map<string, Set<string>>()
  const parts = modules.map(name => {
    const { outputText } = ts.transpileModule(read(collection, `scripts/copy/${name}.ts`), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, removeComments: false } })
    return outputText
      .replace(/^import \{([^}]+)\} from '([^']+)';?\n/gm, (_, names: string, from: string) => {
        if (from.startsWith('node:')) imports.set(from, new Set([...imports.get(from) ?? [], ...names.split(',').map(each => each.trim())]))
        return ''
      })
      .replace(/^export (?=(async )?(function|const|class|interface) )/gm, '')
      .replace(/^export \{\};\n/gm, '')
      .trim()
  })
  const from = [...imports].map(([module, names]) => `import { ${[...names].sort().join(', ')} } from '${module}'`)
  return [
    '#!/usr/bin/env node',
    `// copy.mjs of govengers/ui @ ${collection.commit}, Apache-2.0. Generated from scripts/copy/ of the repository.`,
    '// It reads files from the site below, writes into the project\'s src/ (and, for `start`, its root), and sends nothing.',
    '// --update also reads the repository on GitHub: what a copy said that was made before there was a record of copies.',
    ...from, '', ...parts.flatMap(part => [part, '']), site.trim(), '',
  ].join('\n')
}
