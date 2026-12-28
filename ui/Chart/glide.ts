// How a Chart gets from its old numbers to the new ones. Places are percentages by name: one that was
// there before glides to its new place, a new one stands there at once. Nothing moves on the first
// paint. The browser itself works out the curve: an animation without keyframes is read each frame, so
// lines, bars and labels keep step whatever `--ui-ease` is.
import { onBeforeUnmount, shallowRef, watch, type Ref, type ShallowRef } from 'vue'

export interface Scene {
  /** The categories by key, in order. */
  keys: readonly string[]
  /** Every place that is drawn, by name. */
  places: ReadonlyMap<string, number>
}

/**
 * What became of the categories: `move` bands to the left when a window went on, 0 when they are the
 * same (or some came at an end), undefined when they are others: another month.
 */
export function moved(before: readonly string[], now: readonly string[]): number | undefined {
  if (before.length === 0 || now.length === 0) return undefined
  const known = new Map(before.map((key, index) => [key, index]))
  const kept = now.filter(key => known.has(key)).length
  if (kept * 2 < Math.max(before.length, now.length)) return undefined
  const first = now.findIndex(key => known.has(key))
  return before.length === now.length && kept < now.length ? known.get(now[first]!)! - first : 0
}

const same = (a: Scene, b: Scene): boolean => a.places.size === b.places.size && a.keys.length === b.keys.length
  && a.keys.every((key, index) => key === b.keys[index]) && [...a.places].every(([name, place]) => b.places.get(name) === place)

export interface Glide {
  places: ShallowRef<ReadonlyMap<string, number>>
  /** Bands the plot still has to go to the left. */
  behind: Ref<number>
  /** Counts the times the categories were others: the marks fade in anew for it. */
  scene: Ref<number>
}

export function useGlide(target: () => Scene, host: () => HTMLElement | null | undefined): Glide {
  const places = shallowRef(target().places)
  const behind = shallowRef(0)
  const scene = shallowRef(0)
  let clock: Animation | undefined
  let frame = 0

  function stop(): void {
    clock?.cancel()
    clock = undefined
    cancelAnimationFrame(frame)
  }

  function start(from: ReadonlyMap<string, number>, to: ReadonlyMap<string, number>, bands: number): void {
    const element = host()
    const style = element && getComputedStyle(element)
    const ms = style ? parseFloat(style.getPropertyValue('--ui-duration-slow')) * (style.getPropertyValue('--ui-duration-slow').trim().endsWith('ms') ? 1 : 1000) : 0
    if (!element?.animate || !(ms > 0) || style!.getPropertyValue('--ui-motion').trim() === '0' || document.hidden) {
      places.value = to
      behind.value = 0
      return
    }
    clock = element.animate([], { duration: ms, easing: style!.getPropertyValue('--ui-ease').trim() || 'ease' })
    const tick = (): void => {
      const done = clock?.effect?.getComputedTiming().progress ?? 1
      if (done >= 1) {
        places.value = to
        behind.value = 0
        return stop()
      }
      places.value = new Map([...to].map(([name, place]) => { const old = from.get(name); return [name, old === undefined ? place : old + (place - old) * done] }))
      behind.value = bands * (1 - done)
      frame = requestAnimationFrame(tick)
    }
    tick()
  }

  watch(target, (now, before) => {
    // A page that renders again hands over new arrays with the same numbers.
    if (same(now, before)) return
    stop()
    const bands = moved(before.keys, now.keys)
    if (bands === undefined) {
      if (before.keys.length > 0 && now.keys.length > 0) scene.value += 1
      places.value = now.places
      behind.value = 0
    } else start(places.value, now.places, bands === 0 ? 0 : behind.value + bands)
  })
  onBeforeUnmount(stop)
  return { places, behind, scene }
}
