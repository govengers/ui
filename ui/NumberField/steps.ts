// How a quantity goes up and down. Everything is a whole number (of the last decimal), so nothing drifts.

export interface Grid {
  /** One step. */
  by: number
  /** Steps land on whole multiples of `by`: packs. The limits are such multiples, too. */
  packs: boolean
  min?: number | undefined
  max?: number | undefined
}

/** In packs the limits are whole packs, too: of 90 pieces in packs of 12 one can have 84. */
export function gridOf(by: number, packs: boolean, min?: number, max?: number): Grid {
  if (!packs) return { by, packs, min, max }
  return { by, packs, min: min === undefined ? undefined : Math.ceil(min / by) * by, max: max === undefined ? undefined : Math.floor(max / by) * by }
}

/** The value so many steps on, inside the limits; from between two packs to the next whole one. */
export function stepped(from: number, steps: number, { by, packs, min = -Infinity, max = Infinity }: Grid): number {
  const to = packs ? ((steps > 0 ? Math.floor(from / by) : Math.ceil(from / by)) + steps) * by : from + steps * by
  return Math.min(Math.max(to, min), max)
}

/** Whole packs for a quantity: upwards, because somebody needs that much. undefined: no pack inside the limits covers it, and it is refused as it was typed. */
export function packed(value: number, { by, min = -Infinity, max = Infinity }: Grid): number | undefined {
  const up = Math.ceil(value / by) * by
  return up > max || up < min || (value < 0 && min >= 0) ? undefined : up
}

/**
 * A button that does it once on a press and, held down, again and again, faster and faster: after half a
 * second, then from 120 ms down to 50. A finger that scrolls over it does nothing. `end`: let go.
 */
export function useHold(step: (steps: number) => void, end: () => void) {
  let timer: ReturnType<typeof setTimeout> | undefined
  let held = false
  function stop(): void {
    clearTimeout(timer)
    timer = undefined
  }
  function release(): void {
    const running = held && timer !== undefined
    stop()
    if (running) end()
  }
  return {
    stop,
    on: (steps: number) => ({
      pointerdown(event: PointerEvent): void {
        if (event.button !== 0) return
        held = false
        let pause = 120
        const again = (): void => {
          held = true
          step(steps)
          timer = setTimeout(again, pause)
          pause = Math.max(50, pause * 0.8)
        }
        stop()
        timer = setTimeout(again, 500)
      },
      pointerup: release,
      pointerleave: release,
      pointercancel: release,
      // The focus stays where it is, and a long press opens no menu.
      mousedown: (event: Event): void => event.preventDefault(),
      contextmenu: (event: Event): void => event.preventDefault(),
      click(): void {
        if (held) return void (held = false)
        step(steps)
        end()
      },
    }),
  }
}
