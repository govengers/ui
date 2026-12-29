// What leaves a <TransitionGroup name="ui-list"> gives up its place at once and fades where it stood (ui/motion.css). Two
// things in the CSS of a piece undo that, and both look right until somebody films it: a row with a `position` of its own,
// which would keep its place, and a list that is a flex or a grid box, out of whose flow a row stands at its beginning.
import { expect, test } from 'bun:test'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { Glob } from 'bun'

const root = join(import.meta.dir, '..')
const attributes = `((?:"[^"]*"|'[^']*'|[^>"'])*)`
const group = new RegExp(`(?:<(\\w+)${attributes}>\\s*)?<TransitionGroup\\b${attributes}>`, 'g')
const attribute = (of: string, name: string): string | undefined => new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(of)?.[1]

/** The styles of a component, those in files of their own among them. */
function styles(file: string, source: string): string {
  const own = [...source.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(([, css]) => css!)
  const beside = [...source.matchAll(/<style[^>]*\ssrc="([^"]+)"/g)].map(([, path]) => join(dirname(file), path!)).filter(existsSync).map((path) => readFileSync(path, 'utf8'))
  return [...own, ...beside].join('\n').replace(/\/\*[\s\S]*?\*\//g, '')
}

/** What is wrong with the lists of one component, a line for each. */
function faults(file: string, source: string): string[] {
  return [...source.matchAll(group)].flatMap(([, parent = '', around = '', own = '']) => {
    // A row that goes at once has no way out.
    if (!/(?:^|\s):?name="[^"]*ui-list\b/.test(own) || /\s@leave="[^"]*done\(\)"/.test(own)) return []
    const tag = attribute(own, 'tag')
    const names = (tag ? attribute(own, 'class') : attribute(around, 'class'))?.trim().split(/\s+/).map((name) => `.${name}`) ?? [tag ?? parent]
    const list = names.join('')
    const ends = new RegExp(`(?:^|[\\s>+~])(?:${names.join('|').replaceAll('.', '\\.')})(?![\\w-])[^\\s>+~]*$`)
    const rules = [...styles(file, source).matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, selectors]) => selectors!.split(',').some((selector) => ends.test(selector.trim()))).map(([, , body]) => body!)
    return [
      ...(rules.some((body) => /display:\s*(?:inline-)?(?:flex|grid)\b/.test(body)) ? [`${list} is a flex or a grid box: what leaves would stand at its beginning`] : []),
      ...(rules.some((body) => /position:\s*(?:relative|absolute|fixed|sticky)\b/.test(body)) ? [] : [`${list} has no position: what leaves is as wide as something around it`]),
    ]
  })
}

test('what leaves is out of the flow, whatever the rule of the row says, and as wide as it was', () => {
  const rule = /\.ui-list-leave-active\s*\{([^}]*)\}/.exec(readFileSync(join(root, 'ui', 'motion.css'), 'utf8'))![1]!
  expect(rule).toContain('position: absolute !important')
  expect(rule).toContain('width: 100%')
})

test('every list of rows that leave holds them where they stood', () => {
  const files = ['ui', 'pages', 'demo/src'].flatMap((folder) => [...new Glob('**/*.vue').scanSync(join(root, folder))].map((file) => join(folder, file)))
  const sources = files.map((file) => [file, readFileSync(join(root, file), 'utf8')] as const).filter(([, source]) => source.includes('ui-list'))
  expect(sources.length).toBeGreaterThan(10)
  expect(sources.flatMap(([file, source]) => faults(join(root, file), source).map((fault) => `${file}: ${fault}`))).toEqual([])
})

test('it tells a list that is right from one that is not', () => {
  const list = (css: string, more = '') => faults('/nowhere.vue', `<template><TransitionGroup tag="ul" name="ui-list" class="box rows" @before-leave="(row) => row.setAttribute('inert', '')"${more}><li /></TransitionGroup></template><style scoped>${css}</style>`)
  expect(list('.rows { position: relative; } .rows li { display: grid; }')).toEqual([])
  expect(list('.rows { position: relative; display: flex; flex-direction: column; }')).toHaveLength(1)
  expect(list('.page > .rows { position: relative; display: grid; }', ' @leave="(_row, done) => done()"')).toEqual([])
  expect(list('.rows { margin: 0; }')).toHaveLength(1)
})
