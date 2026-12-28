// The fake server behind the demos, for the whole site: loaded once, with the first page or preview
// that shows a piece. A route that needs it says `beforeEnter: needLive`.
import type { App } from 'vue'

let site: App | undefined
let loaded: Promise<void> | undefined

/** For start.ts. */
export const hostLive = (app: App): void => { site = app }

export function needLive(): Promise<void> {
  loaded ??= Promise.all([import('../fake/live'), import('../../../ui/blocks/FeedbackCapture/feedback')]).then(([{ plugin }, { installFeedbackBuffer }]) => {
    // First, so FeedbackCapture's report holds the console lines and failed requests of every demo.
    installFeedbackBuffer()
    site!.use(plugin)
  })
  return loaded
}
