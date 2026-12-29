// copy.ts: the copy command as one TypeScript file for Bun that somebody can read before running
// it. The modules of scripts/copy as they are written, one after the other, the last of which
// fetches the items from this site.

import { home, repository } from '../../demo/src/site/files/prompts'
import { read, type Collection } from './collection'

const modules = ['item', 'merge', 'project', 'run', 'published']
/** What a module takes from the site's own code stands in the file as a value. */
const constants: Readonly<Record<string, string>> = { home, repository }

export function copyCommand(collection: Collection): string {
  const imports = new Map<string, Set<string>>()
  const values = new Set<string>()
  const parts = modules.map(module => read(collection, `scripts/copy/${module}.ts`)
    .replace(/^import (?:type )?\{([^}]+)\} from '([^']+)'\n/gm, (_, list: string, from: string) => {
      const names = list.split(',').map(name => name.trim())
      if (from.startsWith('node:')) imports.set(from, new Set([...imports.get(from) ?? [], ...names]))
      // Another module of the command stands in the file already.
      else if (!/^\.\/\w+$/.test(from)) for (const name of names) values.add(`const ${name} = '${constantOf(name, module)}'`)
      return ''
    })
    .replace(/^export (?=(?:async )?(?:function|const|class|interface|type) )/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim())
  return `${[
    [
      '#!/usr/bin/env bun',
      `// copy.ts of govengers/ui @ ${collection.commit}, Apache-2.0. Generated from scripts/copy/ of the repository.`,
      '// It reads files from the site below, writes into the project\'s src/ (and, for `start`, its root), and sends nothing.',
      '// --update also reads the repository on GitHub: what a copy said that was made before there was a record of copies.',
    ].join('\n'),
    [...imports].map(([from, names]) => `import { ${[...names].sort().join(', ')} } from '${from}'`).join('\n'),
    [...values].join('\n'),
    ...parts,
  ].join('\n\n')}\n`
}

function constantOf(name: string, module: string): string {
  const value = constants[name]
  if (value === undefined) throw new Error(`scripts/copy/${module}.ts imports ${name}, which copy.ts does not carry: only ./<module>, node: and ${Object.keys(constants).join(', ')}`)
  return value
}
