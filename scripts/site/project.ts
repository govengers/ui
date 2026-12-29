// What `bun copy.ts start <look>` writes beside pieces and look: the files of a project from
// templates/, the frame's pieces, the server that runs in the browser, the workbooks. Two shapes
// share the most of it: `prototype`, whose data lives in the browser until there is a server, and
// `livewire`, with sign-in and the generated client.

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, posix } from 'node:path'
import { importsOf, messagesOf } from '../contract'
import type { Item } from '../copy/item'
import { isPiece, read, type Collection } from './collection'
import { piecesBase } from './pieces-base'
import { foundationName, item, textsOf } from './registry'

const template = (from: string, target: string): { path: string; target: string } => ({ path: `templates/${from}`, target })
const engine = ['clock', 'engine', 'query', 'rest', 'rules', 'socket', 'store', 'world']

export function projectItems(collection: Collection): Item[] {
  const shapes = {
    prototype: [
      template('prototype/main.ts', 'src/main.ts'), template('prototype/App.vue', 'src/App.vue'), template('prototype/router.ts', 'src/router.ts'), template('project/feedback.ts', 'src/feedback.ts'), template('prototype/Home.vue', 'src/pages/Home/Home.vue'),
    ],
    livewire: [
      ...['main.ts', 'App.vue', 'session.ts', 'router.ts', 'feedback.ts', 'LoginRoute.vue', 'changelog.ts'].map(file => template(`project/${file}`, `src/${file}`)),
      template('project/Home.vue', 'src/pages/Home/Home.vue'), template('project/changelog/0.1.md', 'changelog/0.1.md'),
    ],
  }
  const shape = (name: keyof typeof shapes, description: string, first: string[]): Item => {
    const pieces = piecesOf(collection, [...shapes[name].map(({ path }) => path), 'templates/project/app-map.ts'])
    const order = [foundationName, ...first, ...new Set(pieces.flatMap(piece => collection.cards.find(card => card.name === piece)!.order)), 'project', 'project-docs', `project-${name}`]
    return item(collection, { name: `project-${name}`, description, categories: ['project'], page: 'agents.md', packages: ['vue', 'vue-router', 'vue-i18n'], uses: order.slice(0, -1), files: shapes[name], meta: { order, livewire: name === 'livewire', messages: textsOf(messagesOf(shapes[name].map(({ path }) => read(collection, path)))) } })
  }
  return [
    item(collection, {
      name: 'project', description: 'What every project gets: build, types, lint, the design contract', categories: ['project'], page: 'agents.md',
      files: [
        { path: 'package.json', target: 'package.json', content: manifest(collection) },
        ...['index.html', 'vite.config.ts', 'tsconfig.json', 'DESIGN.md', 'AGENTS.md', 'CLAUDE.md', 'justfile'].map(file => template(`project/${file}`, file)),
        template('project/gitignore', '.gitignore'), { path: 'env.d.ts', target: 'env.d.ts' },
        template('project/app-map.ts', 'scripts/app-map.ts'), ...['ui-lint', 'contrast', 'contrast-core', 'brand/oklch'].map(name => ({ path: `scripts/${name}.ts`, target: `scripts/${name}.ts` })),
      ],
      meta: { append: ['AGENTS.md', 'justfile', '.gitignore'] },
    }),
    docsItem(collection),
    item(collection, {
      name: 'pieces-base', description: 'The base styles for an app that has styles of its own: only inside the pieces, the page around them stays as it is', categories: ['project'], page: 'patterns/adding-to-an-app-that-exists.md',
      uses: [foundationName], files: [{ path: 'ui/base.css', target: 'src/ui/pieces-base.css', content: piecesBase(read(collection, 'ui/base.css')) }], meta: { order: [foundationName, 'pieces-base'] },
    }),
    item(collection, {
      name: 'mock-server', description: 'A server that runs in the browser: lists, filters, calls and uploads over your own rows', categories: ['project'], page: 'patterns/working-without-a-backend.md',
      files: [
        template('prototype/data.ts', 'src/mock/data.ts'), template('prototype/feedback.ts', 'src/mock/feedback.ts'), ...['api.ts', 'types.ts', 'filters.ts', 'pair.ts'].map(file => template(`prototype/${file}`, `src/api/${file}`)),
        ...engine.map(file => ({ path: `demo/src/fake/${file}.ts`, target: `src/mock/${file}.ts` })), ...['runtime.ts', 'vue.ts'].map(file => ({ path: `demo/src/api/${file}`, target: `src/api/${file}` })),
      ],
    }),
    shape('prototype', 'An application whose data lives in the browser until it has a server', ['mock-server']),
    shape('livewire', 'An application with sign-in and live data from a govengers/livewire server; it compiles once the server has generated src/api/', []),
  ]
}

/** The pieces that files import from `./ui/...`. */
function piecesOf(collection: Collection, files: readonly string[]): string[] {
  const names = new Map(collection.cards.filter(isPiece).flatMap(card => card.files.map(path => [path, card.name] as const)))
  return [...new Set(files.flatMap(file => importsOf(read(collection, file))).flatMap(from => {
    const path = /(?:^|\/)((?:ui|pages)\/.+)$/.exec(from)?.[1]
    return path === undefined ? [] : names.get(path) ?? names.get(`${path}.ts`) ?? []
  }))]
}

/** The workbooks and the knowledge a project keeps, and the skills that lead to them. */
function docsItem(collection: Collection): Item {
  const walk = (folder: string): string[] => readdirSync(join(collection.root, folder)).sort().flatMap(name => {
    const path = posix.join(folder, name)
    return statSync(join(collection.root, path)).isDirectory() ? walk(path) : [path]
  })
  const kept = ['_shared', 'copy-piece', 'build-page', 'review-ui', 'work-through-feedback', 'design-direction', 'groom']
  return item(collection, {
    name: 'project-docs', description: 'The workbooks for copying, building and reviewing, and the design knowledge they name', categories: ['project'], page: 'agents.md',
    files: [
      ...['workbooks/README.md', ...kept.flatMap(name => walk(`workbooks/${name}`)), ...walk('knowledge'), 'journal/runs/README.md'].map(path => ({ path, target: `docs/ui/${path}` })),
      ...['ui-copy', 'ui-page', 'ui-review', 'ui-feedback'].map(name => ({ path: `skills/${name}/SKILL.md`, target: `.claude/skills/${name}/SKILL.md` })),
    ],
  })
}

function manifest(collection: Collection): string {
  const { devDependencies } = JSON.parse(readFileSync(join(collection.root, 'package.json'), 'utf8')) as { devDependencies: Record<string, string> }
  const tools = ['@types/bun', '@vitejs/plugin-vue', 'typescript', 'vite', 'vue-tsc']
  const ours = ['date-fns', 'vue', 'vue-i18n', 'vue-router']
  return JSON.stringify({
    name: '%SLUG%', private: true, type: 'module',
    scripts: { dev: 'vite', build: 'vue-tsc --noEmit && vite build', check: 'vue-tsc --noEmit', lint: 'bun scripts/ui-lint.ts src/ui src/pages', contrast: 'bun scripts/contrast.ts', 'app-map': 'bun scripts/app-map.ts', commentary: 'bun scripts/commentary/run.ts' },
    dependencies: Object.fromEntries(ours.map(name => [name, collection.versions.get(name)!.slice(name.length + 1)])),
    devDependencies: Object.fromEntries(tools.map(name => [name, devDependencies[name]!])),
  }, null, 2)
}

