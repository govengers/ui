// glides: how far each bar still is from its place while it glides there. The lines between the bars read it and
// go along, or an arrow would end where its bar is not yet.
import { onScopeDispose, shallowRef, type Ref } from 'vue'

export interface Glides {
  /** Px along the time, by the id of the bar; without those that stand. */
  away: Readonly<Ref<ReadonlyMap<string, number>>>
  /** It sets out `by` px from its place. */
  start: (id: string, by: number, animation: Animation) => void
}

export function useGlides(): Glides {
  const away = shallowRef<ReadonlyMap<string, number>>(new Map())
  const running = new Map<string, { by: number; animation: Animation }>()
  let frame = 0
  function look(): void {
    const now = new Map<string, number>()
    for (const [id, { by, animation }] of running) {
      // Null once it has arrived, or was called off.
      const share = animation.effect?.getComputedTiming().progress
      if (share == null) running.delete(id)
      else now.set(id, by * (1 - share))
    }
    away.value = now
    frame = running.size > 0 ? requestAnimationFrame(look) : 0
  }
  onScopeDispose(() => cancelAnimationFrame(frame))
  return {
    away,
    start(id, by, animation) {
      running.set(id, { by, animation })
      // At once, before the first picture with the new places.
      cancelAnimationFrame(frame)
      look()
    },
  }
}
