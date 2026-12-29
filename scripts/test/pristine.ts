// What a test file changes in the document, its address, its classes and the global object, the next file does not see.
// jsdom lays nothing out, so many tests put their own `clientWidth` or `getBoundingClientRect` on a
// prototype; one that forgets to take it back, or takes back another file's, failed eighty tests behind it
// in a run of one process, and now and then one in a run of several.

/** Remembers how things stand and gives the function that puts them back. */
export function pristine(view: Window & typeof globalThis): () => void {
  const classes = ['EventTarget', 'Node', 'Element', 'HTMLElement', 'HTMLInputElement', 'HTMLTextAreaElement', 'HTMLSelectElement', 'HTMLButtonElement', 'HTMLDialogElement', 'HTMLImageElement', 'HTMLMediaElement', 'HTMLCanvasElement', 'SVGElement', 'Document', 'Navigator', 'Range', 'Selection', 'Storage'] as const
  // On these every property is the harness's; on the two global objects a module may leave one of its own.
  const whole: object[] = [...classes.map((name) => view[name].prototype), view.document, view.navigator]
  const before = [...whole, view, globalThis].map((target) => [target, new Map(Reflect.ownKeys(target).map((key) => [key, Object.getOwnPropertyDescriptor(target, key)!]))] as const)
  const { document: page, history, location } = view
  // The root and the body stay for the whole run: a size of their own is taken off them. jsdom keeps its caches there under symbols.
  const names = (element: Element): string[] => Object.getOwnPropertyNames(element)
  const lasting = [page.documentElement, page.body].map((element) => [element, names(element)] as const)
  const [address, elements] = [location.href, [page.documentElement, page.body].map((element) => [element, [...element.attributes].map(({ name, value }) => [name, value] as const)] as const)]
  const same = (one: PropertyDescriptor, other: PropertyDescriptor): boolean => Object.is(one.value, other.value) && one.get === other.get && one.set === other.set
  return () => {
    // A style in the head, the language on the page, the address: whoever comes next finds a new document.
    page.head.replaceChildren()
    history.replaceState(null, '', address)
    for (const [element, attributes] of elements) {
      for (const { name } of [...element.attributes]) element.removeAttribute(name)
      for (const [name, value] of attributes) element.setAttribute(name, value)
    }
    for (const [element, kept] of lasting) for (const name of names(element)) if (!kept.includes(name)) Reflect.deleteProperty(element, name)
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
