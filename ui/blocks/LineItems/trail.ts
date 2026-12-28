// trail: what was done to the lines, one step after the other, and the way back. A cell somebody wrote is a
// step, as on a sheet, and so is a line that was added, moved, deleted or pasted. The last two stand in the
// history of the application as well, with their toast: wherever a step is taken back, it changes the pile.

/** Each way answers whether there was anything left to do: a line may be gone by now. */
export interface Step { back: () => boolean; forth: () => boolean }

export interface Trail {
  /** It happened, for the first time or again. */
  did: (step: Step) => void
  undid: (step: Step) => void
  last: () => Step | undefined
  undo: () => boolean
  redo: () => boolean
  clear: () => void
}

/** Nobody goes back further. */
const kept = 100

export function createTrail(): Trail {
  const done: Step[] = []
  const undone: Step[] = []
  function take(pile: Step[], step: Step): boolean {
    const at = pile.indexOf(step)
    if (at >= 0) pile.splice(at, 1)
    return at >= 0
  }
  /** The last step that still does something; those before it that do nothing are forgotten on the way. */
  function go(pile: Step[], way: keyof Step): boolean {
    for (let step = pile.at(-1); step; step = pile.at(-1)) {
      if (step[way]()) return true
      take(pile, step)
    }
    return false
  }
  return {
    did(step) {
      // Something new: what was taken back before did not happen.
      if (!take(undone, step)) undone.length = 0
      done.push(step)
      if (done.length > kept) done.shift()
    },
    undid(step) {
      take(done, step)
      undone.push(step)
    },
    last: () => done.at(-1),
    undo: () => go(done, 'back'),
    redo: () => go(undone, 'forth'),
    clear: () => void (done.length = undone.length = 0),
  }
}
