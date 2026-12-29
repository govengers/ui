// The page recipes of a view, of which the look on screen has one. Each is loaded when it is asked for.
import { defineAsyncComponent, type Component } from 'vue'

export function recipes<Name extends string>(load: Record<Name, () => Promise<{ default: Component }>>) {
  // Another look on the running page brings another recipe: that one comes when it is there.
  const pages = Object.fromEntries(Object.entries<() => Promise<{ default: Component }>>(load).map(([name, get]) => [name, defineAsyncComponent(get)])) as Record<Name, Component>
  return {
    pages,
    /** Before the view is entered: the page before it stays until then. What is loaded stands here itself, or its first frame would be the bare ground. */
    ready: async (name: Name): Promise<void> => { pages[name] = (await load[name]()).default },
  }
}
