// The copy command of a checkout: `just copy ListPage --to ../app` takes the files from here, as
// they are now. The site offers the same command as one file, copy.mjs (scripts/site/command.ts),
// which takes them from the published items.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { home } from '../demo/src/site/files/prompts'
import type { Item } from './copy/item'
import { run, type Source } from './copy/run'
import { stillMissing } from './not-here'
import { readCollection } from './site/collection'
import { projectItems } from './site/project'
import { registry } from './site/registry'

const root = join(import.meta.dir, '..')

export function checkout(from = root): Source {
  const collection = readCollection(from)
  const items = new Map<string, Item>([...registry(collection), ...projectItems(collection)].map(item => [item.name, item]))
  return {
    home,
    item: async name => items.get(name),
    known: async () => ({ items: [...items.values()].map(({ name, description, categories, meta }) => ({ name, description, words: meta.intent, group: categories[0]! })), missing: stillMissing(collection.cards) }),
    bytes: async address => readFileSync(join(from, address.slice(`${home}r/`.length))),
    was: async (commit, path) => {
      const { success, stdout } = Bun.spawnSync(['git', '-C', from, 'show', `${commit}:${path}`], { stderr: 'ignore' })
      return success ? stdout.toString() : undefined
    },
  }
}

if (import.meta.main) process.exit(await run(process.argv.slice(2), checkout()))
