// Modules a plugin of the demonstrator makes of files. They are made again when one of those changes, comes or
// goes, and the page is loaded anew only if they say something else then. Watching the files alone told of
// changes: a new pattern was in no list until the server started again.
import { join, relative } from 'node:path'
import type { Plugin } from 'vite'

/** `make` gives the source of one of the plugin's modules, `from` knows the files they are made of, by their path in the repository. */
export function madeOf(root: string, from: RegExp, make: (id: string) => string | undefined): Pick<Plugin, 'configureServer' | 'load' | 'hotUpdate'> {
  const last = new Map<string, string>()
  /** Differs from what was given out; also when it cannot be made any more, for its file is gone. */
  const differs = ([id, before]: readonly [string, string]): boolean => { try { return make(id) !== before } catch { return true } }
  return {
    // Vite watches the demonstrator's own folder and what it has loaded, not a file that comes to the collection.
    configureServer(server) { server.watcher.add(['ui', 'pages', 'patterns'].map(folder => join(root, folder))) },
    load(id) {
      const source = make(id)
      if (source !== undefined) last.set(id, source)
      return source
    },
    hotUpdate({ file, modules }) {
      if (!from.test(relative(root, file))) return undefined
      const { moduleGraph, hot } = this.environment
      const old = [...last].filter(differs).flatMap(([id]) => moduleGraph.getModuleById(id) ?? [])
      if (old.length === 0) return undefined
      for (const module of old) moduleGraph.invalidateModule(module)
      hot.send({ type: 'full-reload' })
      return modules
    },
  }
}
