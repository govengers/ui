// What has to be true of the published files before anybody reads them.

import { posix } from 'node:path'
import { home } from '../../demo/src/site/files/prompts'
import { importsOf } from '../contract'
import type { Item } from '../copy/item'
import type { Files } from './collection'
import { applicationBudget } from './applications'
import { listBudget } from './lists'
import { pageBudget } from './pieces'
import { skillBudget } from './skill'

/** The most a file may weigh, by its address; the first that fits counts. */
const budgets: [RegExp, number][] = [
  [/^llms\.txt$/, listBudget],
  [/SKILL\.md$/, skillBudget],
  // One entry of about 350 bytes per piece and module, for scripts more than for eyes: it grows with the collection.
  [/^r\/registry\.json$/, 80 * 1024],
  [/^apps\/.+\.md$/, applicationBudget],
  [/^(looks\/.+|looks|patterns|apps|agents|not-here)\.md$/, 12 * 1024],
  // Every colour of a look and every pair that was measured: grows with the tokens, and is asked for by who needs the data.
  [/^looks\/.+\.json$/, 22 * 1024],
  // Names every token there is, about 200 of them, and is read once for a look.
  [/^ui\/tokens\.md$/, 20 * 1024],
  [/\.md$/, pageBudget],
]

/** Every file with something wrong, as `address: what`. `base` is where the pages think the site begins, `built` what Vite has put there; without it nothing is said about that. */
export function problems(files: Files, url = home, base = '/', built?: ReadonlySet<string>): string[] {
  const texts = [...files].filter((entry): entry is [string, string] => typeof entry[1] === 'string')
  /** An address that is served: the file itself, or its page. */
  const served = (address: string): boolean => address === '' || files.has(address) || files.has(`${address}.html`) || files.has(`${address.replace(/\/?$/, '/')}index.html`) || (built?.has(address) ?? address.startsWith('assets/'))
  const tokens = tokensOf(files)
  return texts.flatMap(([address, text]) => [
    ...tooBig(address, text),
    ...(address.endsWith('.md') ? namesIn(text).filter(name => !tokens.has(name)).map(name => `${address}: names ${name}, which no file declares or reads`) : []),
    // The mock server's messages and the pieces' own texts may hold one; the prose of the site may not.
    ...(/\.(md|txt|html)$/.test(address) && text.includes('\u2014') ? [`${address}: holds a long dash (U+2014)`] : []),
    ...linksOf(address, text, url, base).filter(link => !served(link)).map(link => `${address}: leads to ${link || '/'}, where nothing is`),
    ...(/%[A-Z]{2,}%/.test(text) && /\.(md|txt|html)$/.test(address) ? [`${address}: holds a placeholder`] : []),
  ]).concat(twice([...files.keys()]), orderProblems(files))
}

/** The properties of a built stylesheet that lost their value: the minifier writes `border-image: none` as `border-image:`, which says nothing, and what it should end goes on. */
export const emptied = (css: string): string[] => [...new Set([...css.matchAll(/[{;]([a-z][a-z-]*):(?=[;}])/g)].map(([, name]) => name!))]

/** Two addresses that differ only in their capitals are one file on the disks of most people. */
function twice(addresses: readonly string[]): string[] {
  const seen = new Map<string, string>()
  return addresses.flatMap(address => {
    const other = seen.get(address.toLowerCase())
    seen.set(address.toLowerCase(), address)
    return other === undefined ? [] : [`${address}: is ${other} on a disk that does not tell capitals apart`]
  })
}

function tooBig(address: string, text: string): string[] {
  const budget = budgets.find(([pattern]) => pattern.test(address))?.[1]
  const size = Buffer.byteLength(text)
  return budget !== undefined && size > budget ? [`${address}: ${size} bytes, at most ${budget}: shorten its card or its source`] : []
}

const namesIn = (text: string): string[] => [...new Set(text.match(/--ui-[a-z0-9-]*[a-z0-9](?![a-z0-9*-])/g))]

/** Every token the files of the items know, and the beginnings of their names, which a text may speak of. */
function tokensOf(files: Files): Set<string> {
  const names = [...files].filter(([address]) => /^r\/[\w-]+\.json$/.test(address)).flatMap(([, text]) => namesIn(text as string))
  return new Set(names.flatMap(name => name.split('-').map((_, index, parts) => parts.slice(0, index + 1).join('-'))))
}

/** Every address of the site a file names: absolute ones anywhere, relative ones in Markdown links that are no code, those from the root in a page. */
function linksOf(address: string, text: string, url: string, base: string): string[] {
  const code = address.endsWith('.json') && address !== 'r/registry.json'
  const all = code ? [] : [...text.matchAll(new RegExp(`${url.replace(/[.?/]/g, '\\$&')}([\\w./-]*)`, 'g'))].map(([, path]) => path!.replace(/\.$/, ''))
  const relative = /\.(md|txt)$/.test(address) ? [...text.replace(/```[\s\S]*?```|`[^`\n]+`/g, '').matchAll(/\]\(([^)\s]+)\)/g)].map(([, to]) => to!).filter(to => !/^([a-z]+:|#)/.test(to)).map(to => posix.normalize(posix.join(posix.dirname(address), to.split('#')[0]!))) : []
  const led = address.endsWith('.html') ? [...text.matchAll(/\s(?:href|src)="(\/[^"#?]*)/g)].map(([, to]) => to!).filter(to => to.startsWith(base)).map(to => decodeURI(to.slice(base.length))) : []
  // `<Name>` stands for any piece.
  return [...new Set([...all, ...relative, ...led])].filter(link => !/[<>]/.test(link) && !/(^|\/)(r|ui|blocks|pages|patterns|looks|apps)\/$/.test(link))
}

/** The places in a project that a file imports from, but for the client: a server generates it, or it comes with the mock server. */
function importedBy({ target, content }: Item['files'][number]): string[] {
  const code = /\.(ts|vue|css)$/.test(target) ? content.replace(/^\s*\/[/*].*$/gm, '') : ''
  return importsOf(code).flatMap(from => {
    const path = from.startsWith('.') ? posix.join(posix.dirname(target.slice(2)), from) : from.startsWith('@/') ? `src/${from.slice(2)}` : 'src/api/'
    // `%LOOK%` is filled in when the project is made.
    return path.startsWith('src/api/') || path.includes('%') ? [] : [path]
  })
}

/** Each item's order holds what it depends on, before itself, and every name in it is an item. What its files import comes with it. */
function orderProblems(files: Files): string[] {
  const items = new Map([...files].filter(([address]) => /^r\/[\w-]+\.json$/.test(address) && address !== 'r/registry.json').map(([, text]) => JSON.parse(text as string) as Item).map(item => [item.name, item]))
  return [...items.values()].flatMap(item => {
    const { order } = item.meta
    const files = order.flatMap(name => items.get(name)?.files ?? [])
    const brought = new Set(files.map(file => file.target.slice(2)))
    // What every project gets is no project yet: its files are checked with the shape that brings the rest.
    const lacking = item.name === 'project' ? [] : files.flatMap(file => importedBy(file).filter(path => ![path, `${path}.ts`, `${path}/index.ts`].some(each => brought.has(each))).map(path => `${file.path} imports ${path}, which does not come with it`))
    const uses = (name: string): string[] => (items.get(name)?.registryDependencies ?? []).map(address => posix.basename(address, '.json'))
    return [
      ...(order.at(-1) === item.name ? [] : ['its order does not end with itself']),
      ...order.filter(name => !items.has(name)).map(name => `its order names ${name}, which has no item`),
      ...order.filter((name, at) => order.indexOf(name) < at).map(name => `its order names ${name} twice`),
      ...order.flatMap((name, at) => uses(name).filter(needed => !order.slice(0, at).includes(needed)).map(needed => `${name} needs ${needed}, which its order does not bring first`)),
      ...lacking,
      ...item.files.filter(file => file.content.includes('@/fake/')).map(file => `${file.path} imports the demonstrator's own server`),
    ].map(problem => `r/${item.name}.json: ${problem}`)
  })
}
