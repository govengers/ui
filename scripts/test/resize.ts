// The ResizeObserver of the mounted harness (setup.ts installs it; jsdom has none and lays nothing
// out). It never reports by itself: a test plays the browser's notice after a layout with `report()`.
export class TestResizeObserver {
  /** The observer made last, for the test that drives it. */
  static last: TestResizeObserver | undefined
  static readonly #made = new Set<TestResizeObserver>()
  /** The window has another size: every box hears it, whoever was drawn last. */
  static reportAll(): void {
    for (const each of [...TestResizeObserver.#made]) each.report()
  }
  /** After a test: the next one drives none of its observers, and what is still watched of a page that is gone is let go of. */
  static tidy(): void {
    TestResizeObserver.last = undefined
    for (const each of [...TestResizeObserver.#made]) if ([...each.#observed].every((element) => !element.isConnected)) each.disconnect()
  }
  disconnected = false
  readonly #callback: () => void
  readonly #observed = new Set<Element>()
  constructor(callback: () => void) {
    this.#callback = callback
    TestResizeObserver.last = this
  }
  observe(element: Element): void {
    this.disconnected = false
    // One that a module keeps for all it draws was made in an earlier test.
    TestResizeObserver.last ??= this
    this.#observed.add(element)
    TestResizeObserver.#made.add(this)
  }
  unobserve(element: Element): void {
    this.#observed.delete(element)
    if (this.#observed.size === 0) TestResizeObserver.#made.delete(this)
  }
  disconnect(): void {
    this.disconnected = true
    this.#observed.clear()
    TestResizeObserver.#made.delete(this)
  }
  observes(element: Element): boolean {
    return this.#observed.has(element)
  }
  /** The browser's notice after an observed box changed size; nothing when nothing is observed. */
  report(): void {
    if (this.#observed.size > 0) this.#callback()
  }
}
