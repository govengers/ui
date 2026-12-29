// The suite at another moment: `TEST_NOW=2027-03-28T01:58 bun test` starts the clock of every test
// file there, and it goes on from there. Loaded first (bunfig.toml), before anything reads the time.
// What a test calls "yesterday" has to be right at one in the morning, too, on the last day of a month
// and when the clocks change. `just test-hours` runs it at such moments.
const start = process.env['TEST_NOW']
// A worker reads this again before every file, and the clock is moved once.
const done = Symbol.for('test clock')
if (start && !Object.hasOwn(globalThis, done)) {
  Object.defineProperty(globalThis, done, { value: start })
  const Real = Date
  const moved = new Real(start).getTime() - Real.now()
  if (Number.isNaN(moved)) throw new Error(`TEST_NOW is not a moment: ${start}`)
  const read = Real.now
  const now = (): number => read() + moved
  // On the constructor itself: a test that puts a clock of its own there takes it away again.
  Real.now = now
  const Moved: DateConstructor = new Proxy(Real, {
    construct: (_, given: unknown[], made) => Reflect.construct(Real, given.length === 0 ? [now()] : given, made === Moved ? Real : made) as object,
    apply: () => new Real(now()).toString(),
  })
  globalThis.Date = Moved
}
