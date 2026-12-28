// What a test file changes in the document's classes and in the global object, the next file does not see.
// jsdom lays nothing out, so many tests put their own `clientWidth` or `getBoundingClientRect` on a
// prototype; one that forgets to take it back, or takes back another file's, failed eighty tests behind it
// in a run of one process, and now and then one in a run of several.

/** Remembers how things stand and gives the function that puts them back. */
export function pristine(view: Window & typeof globalThis): () => void {
  const classes = ['EventTarget', 'Node', 'Element', 'HTMLElement', 'HTMLInputElement', 'HTMLTextAreaElement', 'HTMLSelectElement', 'HTMLButtonElement', 'HTMLDialogElement', 'HTMLImageElement', 'HTMLMediaElement', 'HTMLCanvasElement', 'SVGElement', 'Document', 'Navigator', 'Range', 'Selection', 'Storage'] as const
  // On these every property is the harness's; on the two global objects a module may leave one of its own.
  const whole: object[] = [...classes.map((name) => view[name].prototype), view.document, view.navigator]
  const before = [...whole, view, globalThis].map((target) => [target, new Map(Reflect.ownKeys(target).map((key) => [key, Object.getOwnPropertyDescriptor(target, key)!]))] as const)
  const same = (one: PropertyDescriptor, other: PropertyDescriptor): boolean => Object.is(one.value, other.value) && one.get === other.get && one.set === other.set
  return () => {
    for (const [target, kept] of before) {
      if (whole.includes(target)) for (const key of Reflect.ownKeys(target)) if (!kept.has(key)) Reflect.deleteProperty(target, key)
      for (const [key, descriptor] of kept) {
        const now = Object.getOwnPropertyDescriptor(target, key)
        if ((!now || !same(now, descriptor)) && (now?.configurable ?? true)) Object.defineProperty(target, key, descriptor)
        else if (now?.writable && !Object.is(now.value, descriptor.value)) Reflect.set(target, key, descriptor.value)
      }
    }
  }
}
