// sight: which part of the time Lanes shows: scrolling to a moment, and zooming with the same moment held
// where it is, in the middle or at the pointer.
import { computed, nextTick, watch, type Ref } from 'vue'
import { unitWidth, type Axis, type LaneScale } from './axis'
import type { Measure } from './measure'

const most = 64

export interface SightOptions {
  box: Readonly<Ref<HTMLElement | null>>
  axis: Readonly<Ref<Axis>>
  measure: Measure
  zoom: Ref<number>
  scale: () => LaneScale
  /** This moment, when it is in the range and may be shown. */
  now: () => number | undefined
  rtl: () => boolean
  /** A card at a bar would stand at the wrong place. */
  leave: () => void
}

export function useSight({ box, axis, measure, zoom, scale, now, rtl, leave }: SightOptions) {
  const roomFor = (): number => Math.max(0, measure.size.value.box - measure.size.value.name - measure.size.value.ends)
  /** To so many units from the start; `share` is where in the room they then stand, 0 to 1. */
  function scrollTo(units: number, share: number, smooth = false): void {
    const left = Math.max(0, units * measure.px.value - roomFor() * share)
    const glides = smooth && Number(box.value && getComputedStyle(box.value).getPropertyValue('--ui-motion')) !== 0
    box.value?.scrollTo?.({ left: rtl() ? -left : left, behavior: glides ? 'smooth' : 'instant' })
  }

  /** Px from the start of the time to the moment that is held; the middle, or the pointer. */
  let held: number | undefined
  /** How far it was scrolled before the page changed: asked afterwards, a narrower time has already cut it. */
  let stood = 0
  watch([axis, measure.px], () => { stood = Math.abs(box.value?.scrollLeft ?? 0) })
  watch([axis, measure.px], ([, px], [before, last]) => {
    if (!box.value || (axis.value === before && px === last)) return
    const share = held ?? roomFor() / 2
    const moment = before.timeAt((stood + share) / last)
    held = undefined
    scrollTo(axis.value.at(moment), roomFor() === 0 ? 0 : share / roomFor())
    measure.look()
  }, { flush: 'post' })

  /** The zoom at which all of it is in sight; there is nothing beyond it. */
  const whole = computed(() => (scale() === 'elapsed' ? 1 : roomFor() / axis.value.units / unitWidth[scale()]))
  /** What is seen: a short range is stretched over the width, and the first press must show. */
  const seen = computed(() => (scale() === 'elapsed' ? Math.max(1, zoom.value) : measure.px.value / unitWidth[scale()]))
  function zoomBy(by: number): void {
    leave()
    zoom.value = Math.min(most, Math.max(whole.value, seen.value * 1.5 ** by))
  }
  function onWheel(event: WheelEvent): void {
    if (!event.ctrlKey || !box.value) return
    event.preventDefault()
    const { left, right } = box.value.getBoundingClientRect()
    held = Math.max(0, (rtl() ? right - event.clientX : event.clientX - left) - measure.size.value.name)
    zoomBy(-Math.sign(event.deltaY) * Math.min(1, Math.abs(event.deltaY) / 40))
  }
  watch(box, (element, before) => {
    before?.removeEventListener('wheel', onWheel)
    element?.addEventListener('wheel', onWheel, { passive: false })
    // One begins today, a little in, or at the first bar.
    const moment = now()
    if (element && moment !== undefined) void nextTick(() => scrollTo(axis.value.at(moment), 0.3))
  }, { flush: 'post' })

  return {
    /** Px there are for the time, between the names and the columns. */
    room: roomFor,
    scrollTo, zoomBy,
    toNow: (): void => { const moment = now(); if (moment !== undefined) scrollTo(axis.value.at(moment), 0.3, true) },
    canOut: computed(() => seen.value > whole.value * 1.001),
    canIn: computed(() => seen.value < most),
  }
}
