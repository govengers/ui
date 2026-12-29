// The end of the published copy.ts (scripts/site/command.ts): the command as somebody runs it in a
// project, with the files from the site, or from another copy of it (--from http://127.0.0.1:4173/ui/).

import { home, repository } from '../../demo/src/site/files/prompts'
import type { Item } from './item'
import { run, type Known, type Source } from './run'

if (typeof Bun === 'undefined') {
  console.error('copy.ts needs Bun, https://bun.sh: bun copy.ts --help')
  process.exit(1)
}

const from = Bun.argv.indexOf('--from')
const site = (from > 0 && Bun.argv[from + 1] || home).replace(/\/?$/, '/')

/** What stands at an address, undefined for nothing. GitHub Pages turns away who asked for very much, for some minutes: what is short is waited for, in seconds. */
async function get(address: string, pauses: readonly number[] = [1, 4, 15]): Promise<Response | undefined> {
  const answer = await fetch(address)
  if (answer.ok || answer.status === 404) return answer.ok ? answer : undefined
  const [pause, ...later] = pauses
  if ((answer.status !== 429 && answer.status < 500) || pause === undefined) {
    throw new Error(`${address} answered ${answer.status}${answer.status === 429 ? `, because too much was asked for from this network. Run the same command again in a quarter of an hour, or in a clone of ${repository}: just copy <names> --to <this folder>` : ''}`)
  }
  await Bun.sleep(pause * 1000)
  return get(address, later)
}

/** The same for what has to be there. */
async function need(address: string): Promise<Response> {
  const answer = await get(address)
  if (!answer) throw new Error(`${address} is not there`)
  return answer
}

const source: Source = {
  home: site,
  item: async name => /^[\w-]+$/.test(name) ? await (await get(`${site}r/${name}.json`))?.json() as Item | undefined : undefined,
  known: async () => {
    const { items, meta: { missing } } = await (await need(`${site}r/registry.json`)).json() as { items: Item[]; meta: Pick<Known, 'missing'> }
    return { items: items.map(({ name, description, categories, meta }) => ({ name, description, words: meta.intent, group: categories[0]! })), missing }
  },
  bytes: async address => new Uint8Array(await (await need(address.replace(home, site))).arrayBuffer()),
  was: async (commit, path) => (await get(`${repository.replace('github.com', 'raw.githubusercontent.com')}/${commit}/${path}`))?.text(),
}

try {
  process.exitCode = await run(Bun.argv.slice(2), source)
} catch (error) {
  console.error(`copy.ts: ${error instanceof Error ? error.message : error}`)
  process.exitCode = 1
}
