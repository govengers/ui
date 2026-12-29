// The published site as files, for agents and for whoever comes without scripts: one HTML file per
// address, a Markdown page for every piece, pattern, look and sample application, llms.txt, the
// files of every piece as JSON, the copy command, the skill. Runs after `vite build` over demo/dist
// (`just site` builds and serves it). It checks what it wrote: every address leads somewhere, every
// file is a size an agent can read, every copy order is complete.
//
//   SITE_URL=http://127.0.0.1:4173/ui/ bun scripts/site.ts    addresses of another place than the public one

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { addressOf, home } from '../demo/src/site/files/prompts'
import { applicationMarkdown, readApplication, stubComponents, type Application } from './site/applications'
import { published, read, readCollection, type Collection, type Files } from './site/collection'
import { copyCommand } from './site/command'
import { emptied, problems } from './site/check'
import { agentsMarkdown, applicationsMarkdown, llms, looksMarkdown, notHereMarkdown, patternsMarkdown } from './site/lists'
import { lookData, lookMarkdown } from './site/looks'
import { html, type Page } from './site/pages'
import { pieceMarkdown } from './site/pieces'
import { projectItems } from './site/project'
import { registry, registryFiles } from './site/registry'
import { skillFiles } from './site/skill'

export interface SiteOptions {
  /** The built index.html. */
  shell: string
  /** The path the site stands under, `/ui/`. */
  base: string
  /** Every address in the texts begins with this. */
  url?: string | undefined
}

/** Every file of the site beside what Vite built, by its address below the root. */
export async function siteFiles(collection: Collection, { shell, base, url = home }: SiteOptions): Promise<Files> {
  const applications = await Promise.all(collection.samples.map(entry => readApplication(collection, entry)))
  const files: Files = new Map<string, string | Uint8Array>([
    ['llms.txt', llms(collection)],
    ['not-here.md', notHereMarkdown(collection)],
    ['looks.md', looksMarkdown(collection)],
    ['patterns.md', patternsMarkdown(collection)],
    ['apps.md', applicationsMarkdown(collection)],
    ['agents.md', agentsMarkdown(collection)],
    ['checklist.md', published(collection, read(collection, 'workbooks/review-ui/checklist.md'), 'workbooks/review-ui/checklist.md', 'checklist.md')],
    ['copy.mjs', copyCommand(collection)],
    ...collection.cards.map(card => [`${addressOf(card)}.md`, pieceMarkdown(collection, card)] as const),
    ...collection.looks.flatMap(look => [[`looks/${look.preset}.md`, lookMarkdown(collection, look)], [`looks/${look.preset}.json`, `${JSON.stringify(lookData(collection, look))}\n`]] as const),
    ...applications.map(application => [`apps/${application.entry.id}.md`, applicationMarkdown(collection, application)] as const),
    ...registryFiles(collection, [...registry(collection), ...projectItems(collection)]),
  ])
  if (url !== home) for (const [address, content] of files) if (typeof content === 'string') files.set(address, content.replaceAll(home, url))
  // Last: its index carries the digest of the skill as it is published.
  for (const [address, content] of skillFiles(collection, text => text.replaceAll(home, url))) files.set(address, content)

  const of = (address: string): string => files.get(address) as string
  for (const page of pages(collection, applications, of)) {
    const document = html(shell, page, base)
    for (const address of page.route === '' ? ['index.html'] : page.route.endsWith('/') ? [`${page.route}index.html`] : [`${page.route}.html`]) files.set(address, document)
  }
  // `/looks/` with a slash: the folder of the eight looks answers as the page of all.
  for (const list of ['looks', 'patterns']) files.set(`${list}/index.html`, files.get(`${list}.html`)!)
  files.set('404.html', html(shell, { route: '404', title: 'Not here', description: 'There is no page at this address.', markdown: 'llms.txt', body: `# There is no page at this address\n\nEvery page of the site stands in [llms.txt](${url}llms.txt).\n` }, base))
  return files
}

/** The addresses people open, each with the text an agent gets for it. */
function pages(collection: Collection, applications: readonly Application[], of: (address: string) => string): Page[] {
  /** A Markdown page of the site as it is: its heading is the title, the line under it the description. */
  const plain = (route: string, markdown = `${route}.md`): Page => {
    const body = of(markdown)
    return { route, markdown, body, title: /^# (.+)$/m.exec(body)![1]!, description: (/^> (.+)$/m.exec(body)?.[1] ?? '').replace(/`/g, '') }
  }
  const pieces = plain('', 'llms.txt')
  return [
    pieces,
    { ...pieces, route: 'components', title: 'Components' },
    { ...plain('foundations', 'ui/tokens.md'), title: 'Foundations' },
    plain('looks'), plain('patterns'), plain('apps'), plain('agents'),
    ...collection.cards.map(card => plain(addressOf(card))),
    ...collection.looks.map(look => ({ ...plain(`looks/${look.preset}`), title: `${look.preset[0]!.toUpperCase()}${look.preset.slice(1)}, a look` })),
    ...applications.flatMap(({ entry, views }) => {
      const page = plain(`app/${entry.id}/`, `apps/${entry.id}.md`)
      // `/vat/:month?` opens without its last part, too. What needs a record has no file: 404.html draws it.
      const open = views.map(view => ({ ...view, path: view.path.replace(/\/:\w+(\([^)]*\))?\?$/, '') })).filter(({ path }) => path !== '/' && path !== '' && !path.includes(':'))
      return [page, ...open.map(view => ({ ...page, route: `app/${entry.id}${view.path}`, title: `${view.title}, ${entry.name}` }))]
    }),
  ]
}

if (import.meta.main) {
  const root = join(import.meta.dir, '..')
  const dist = join(root, 'demo/dist')
  if (!existsSync(join(dist, 'index.html'))) { console.error('demo/dist is not built: bun run build'); process.exit(1) }
  // Kept aside, so that a second run starts from what Vite built.
  const kept = join(dist, 'assets/shell.html')
  if (!existsSync(kept)) writeFileSync(kept, readFileSync(join(dist, 'index.html')))
  stubComponents()
  const collection = readCollection(root)
  const url = process.env['SITE_URL']
  const base = process.env['DEMO_BASE'] ?? '/'
  const files = await siteFiles(collection, { shell: readFileSync(kept, 'utf8'), base, url })
  const built = new Set([...new Bun.Glob('**/*').scanSync(dist)].map(path => path.replaceAll('\\', '/')))
  const wrong = problems(files, url, base, built)
  for (const path of built) if (path.endsWith('.css')) wrong.push(...emptied(readFileSync(join(dist, path), 'utf8')).map(name => `${path}: ${name} has no value left`))
  if (wrong.length > 0) { console.error(`site: ${wrong.length} problems\n${wrong.join('\n')}`); process.exit(1) }
  for (const [address, content] of files) {
    mkdirSync(dirname(join(dist, address)), { recursive: true })
    writeFileSync(join(dist, address), content)
  }
  const size = (address: string): string => `${address} ${(Buffer.byteLength(files.get(address)!) / 1024).toFixed(1)} KB`
  console.log(`site: ${files.size} files from ${collection.commit}, ${size('llms.txt')}, ${size('r/registry.json')}, ${size('.well-known/agent-skills/govengers-ui/SKILL.md')}, ${size('copy.mjs')}`)
}
