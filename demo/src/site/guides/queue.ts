// Eight applications on one page start one after the other, two at a time: the first ones stand
// early, and the later ones find every file already in the browser's cache.
const atOnce = 2
let running = 0
const waiting: (() => void)[] = []

/** Resolves when it is this one's turn; call the answer once when it stands, or when it is gone. */
export async function turn(): Promise<() => void> {
  if (running >= atOnce) await new Promise<void>((resolve) => { waiting.push(resolve) })
  else running += 1
  let over = false
  return () => {
    if (over) return
    over = true
    const next = waiting.shift()
    if (next) next()
    else running -= 1
  }
}
