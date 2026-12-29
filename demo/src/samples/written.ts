// What an application of the samples keeps in this browser, by name: starting over takes all of it away, and
// nothing of the site or of what else the same host has under this address.

/** Where the names stand that this application has written under; the others have a list of their own, and other sites of the same host write here as well. */
let written = 'demo.written'
const named = (): string[] => {
  try { return (JSON.parse(localStorage.getItem(written) ?? '[]') as string[]).filter((key) => typeof key === 'string') } catch { return [] }
}
/** Notes each of them, from the start of an application on. */
export function noteWrites(application: string): void {
  written = `demo.written.${application}`
  const { setItem } = Storage.prototype
  Storage.prototype.setItem = function (key, value) {
    setItem.call(this, key, value)
    const known = named()
    if (!key.startsWith('demo.') && !known.includes(key)) setItem.call(localStorage, written, JSON.stringify([...known, key]))
  }
}
/** What the application kept in this browser: widths, columns, a sentence that was not sent. What the site keeps, whether a person wants keys without Ctrl, and what others keep under this address stays. */
export function forgetAll(): void {
  for (const kept of ['localStorage', 'sessionStorage'] as const) {
    try {
      for (const key of named()) if (key !== 'ui.single-keys') window[kept].removeItem(key)
    } catch { /* A blocked storage keeps nothing. */ }
  }
}
