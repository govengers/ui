// Live previews start one after the other in the time the browser has left between two frames, so
// that a page with a hundred of them scrolls while they come.
type Job = () => void
const waiting = new Set<Job>()
let asked = false

const idle: (run: (deadline: { timeRemaining(): number }) => void) => void = 'requestIdleCallback' in window
  ? run => { requestIdleCallback(run, { timeout: 200 }) }
  : run => { setTimeout(() => run({ timeRemaining: () => 8 }), 16) }

function work(deadline: { timeRemaining(): number }): void {
  asked = false
  for (const job of waiting) {
    waiting.delete(job)
    job()
    if (deadline.timeRemaining() < 6) break
  }
  ask()
}
function ask(): void {
  if (asked || waiting.size === 0) return
  asked = true
  idle(work)
}

/** Runs it soon; the answer takes it back while it still waits. */
export function later(job: Job): () => void {
  waiting.add(job)
  ask()
  return () => { waiting.delete(job) }
}

const near = new Map<Element, () => void>()
const observer = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    if (!isIntersecting) continue
    observer.unobserve(target)
    near.get(target)?.()
    near.delete(target)
  }
}, { rootMargin: '900px 0px' })

/** Once, when the element comes near the screen. The answer stops watching. */
export function whenNear(element: Element, run: () => void): () => void {
  near.set(element, run)
  observer.observe(element)
  return () => { near.delete(element); observer.unobserve(element) }
}
