// Where the commentary stands: at a side of the window, halfway down unless somebody moved it. It is
// pulled out of the way by hand, or with the arrow keys, and stays there on this device.
import { onBeforeUnmount, ref, type Ref } from 'vue'

export interface Place { side: 'start' | 'end'; /** From the top, 0 to 1. */ at: number }

const store = 'ui.commentary.place'
const usual: Place = { side: 'end', at: 0.62 }
const within = (at: number): number => Math.min(0.9, Math.max(0.1, at))

function remembered(): Place {
  try {
    const kept = JSON.parse(localStorage.getItem(store) ?? '') as Partial<Place>
    return { side: kept.side === 'start' ? 'start' : 'end', at: within(Number(kept.at) || usual.at) }
  } catch { return { ...usual } }
}

export function useEdge(): { place: Ref<Place>; onPointerdown: (event: PointerEvent) => void; onKeydown: (event: KeyboardEvent) => void } {
  const place = ref(remembered())
  const move = (to: Place): void => {
    place.value = { ...to, at: within(to.at) }
    try { localStorage.setItem(store, JSON.stringify(place.value)) } catch { /* A private window: for as long as the page stands. */ }
  }
  let drop = (): void => undefined
  onBeforeUnmount(() => drop())

  return {
    place,
    onPointerdown: (event) => {
      if (event.button !== 0) return
      const box = event.currentTarget as HTMLElement
      const from = event.clientY - box.getBoundingClientRect().top - box.offsetHeight / 2
      const [x, y] = [event.clientX, event.clientY]
      let pulled = false
      const pull = (now: PointerEvent): void => {
        if (!pulled && Math.hypot(now.clientX - x, now.clientY - y) < 6) return
        if (!pulled) box.setPointerCapture?.(now.pointerId)
        pulled = true
        const left = now.clientX < window.innerWidth / 2
        move({ side: left === (getComputedStyle(box).direction === 'rtl') ? 'end' : 'start', at: (now.clientY - from) / window.innerHeight })
      }
      // Letting go is no press on what lies under the pointer; the click comes after it.
      const letGo = (): void => { setTimeout(drop) }
      const press = (click: Event): void => { if (pulled) { click.stopPropagation(); click.preventDefault() } }
      drop()
      // The first step may lead out of it; from then on it holds the pointer, also over a frame.
      window.addEventListener('pointermove', pull)
      window.addEventListener('pointerup', letGo)
      window.addEventListener('pointercancel', letGo)
      box.addEventListener('click', press, true)
      drop = () => {
        window.removeEventListener('pointermove', pull)
        window.removeEventListener('pointerup', letGo)
        window.removeEventListener('pointercancel', letGo)
        box.removeEventListener('click', press, true)
      }
    },
    onKeydown: (event) => {
      const by = { ArrowUp: -0.05, ArrowDown: 0.05 }[event.key]
      const rtl = getComputedStyle(event.currentTarget as HTMLElement).direction === 'rtl'
      const side = { ArrowLeft: rtl ? 'end' : 'start', ArrowRight: rtl ? 'start' : 'end' }[event.key] as Place['side'] | undefined
      // Only on the edge itself: a list in its panel has the arrows for itself.
      if ((by === undefined && !side) || event.ctrlKey || event.metaKey || event.altKey || (event.target as Element).closest('[popover="auto"], [popover=""]')) return
      event.preventDefault()
      move({ side: side ?? place.value.side, at: place.value.at + (by ?? 0) })
    },
  }
}
