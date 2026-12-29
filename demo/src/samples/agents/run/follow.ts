// A pane that shows what is happening stays at its end while the reader is there. Whoever has scrolled up
// reads something, and nothing pulls them away; Activity's own Button leads back.
import { onBeforeUnmount, onMounted, watch, type Ref } from 'vue'

/**
 * The nearest box around `inside` that scrolls. `starts`: whether it begins at the end, too. `under`: what stands
 * at its foot and grows, a message of three lines, and would cover the last step.
 */
export function useFollow(inside: Readonly<Ref<HTMLElement | null>>, { starts, under }: { starts: () => boolean; under: () => HTMLElement | undefined }): void {
  let box: HTMLElement | null = null
  let watching: ResizeObserver | undefined
  let there = false
  const near = 48
  // While another pane covers a phone this one is as high as the screen, and where it stands then says nothing.
  const isSeen = (each: HTMLElement | null): each is HTMLElement => each !== null && !each.inert
  const look = (): void => { if (isSeen(box)) there = box.scrollHeight - box.scrollTop - box.clientHeight < near }
  const go = (): void => { if (isSeen(box) && there) box.scrollTop = box.scrollHeight }
  // Whoever opens an entry above reads it: what grows then is what they have opened, and it stays where it is.
  const reads = ({ target }: Event): void => {
    const entry = (target as Element).closest('summary')?.closest('[data-entry]')
    if (entry && entry !== [...inside.value?.querySelectorAll('[data-entry]') ?? []].at(-1)) there = false
  }
  const returns = new MutationObserver(go)
  onMounted(() => {
    box = inside.value?.closest<HTMLElement>('[data-pane]') ?? null
    if (box === null) return
    there = starts()
    go()
    box.addEventListener('scroll', look, { passive: true })
    box.addEventListener('click', reads, { capture: true })
    watching = new ResizeObserver(go)
    watching.observe(inside.value!)
    // Back from the plan, it is at the end again.
    returns.observe(box, { attributeFilter: ['inert'] })
    watch(under, (now, before) => {
      if (before) watching?.unobserve(before)
      if (now) watching?.observe(now)
    }, { immediate: true, flush: 'post' })
  })
  onBeforeUnmount(() => {
    watching?.disconnect()
    returns.disconnect()
    box?.removeEventListener('scroll', look)
    box?.removeEventListener('click', reads, { capture: true })
  })
}
