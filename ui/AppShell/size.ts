// How wide the shell itself is, not the screen: a shell shown in a frame (a preview, a page beside a
// chat) takes the form that fits there. And what sticks to its edges, told to the page.
import { nextTick, onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'

/** phone: tabs at the bottom, up to 48rem. rail: names under icons, up to 64rem. wide: everything. */
export type ShellSize = 'phone' | 'rail' | 'wide'

const sizeAt = (width: number): ShellSize => {
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
  return width <= 48 * rem ? 'phone' : width <= 64 * rem ? 'rail' : 'wide'
}

/**
 * The shell's size, whether it is the page itself, and the height of the banner that stays.
 * `keep` is the attribute of a banner that sticks under the top bar.
 */
export function useShellSize(shell: Readonly<Ref<HTMLElement | null>>) {
  const size = ref<ShellSize>(sizeAt(window.innerWidth))
  /** Not in a scroll box: only then its bars are the page's, and <html> hears of them. */
  const page = ref(true)
  const banner = ref(0)
  let observer: ResizeObserver | undefined

  function measure(): void {
    const element = shell.value
    if (!element) return
    size.value = sizeAt(element.offsetWidth || window.innerWidth)
    banner.value = element.querySelector<HTMLElement>(stays)?.offsetHeight ?? 0
  }
  /** Banners come and go inside the slot: the one that stays is observed when it is there. */
  function follow(): void {
    const element = shell.value
    if (!element || !observer) return
    observer.disconnect()
    observer.observe(element)
    const kept = element.querySelector(stays)
    if (kept) observer.observe(kept)
    measure()
  }
  let changes: MutationObserver | undefined
  onMounted(() => {
    const element = shell.value!
    for (let box = element.parentElement; box && box !== document.body; box = box.parentElement) {
      if (/auto|scroll|hidden/.test(getComputedStyle(box).overflowY)) page.value = false
    }
    observer = new ResizeObserver(measure)
    const banners = element.querySelector('.ui-app-shell__banners')
    if (banners) {
      changes = new MutationObserver(follow)
      changes.observe(banners, { childList: true, subtree: true })
    }
    follow()
  })
  watch([banner, page], ([height, whole]) => {
    if (whole) document.documentElement.style.setProperty('--ui-shell-banner', `${height}px`)
  })
  onBeforeUnmount(() => {
    observer?.disconnect()
    changes?.disconnect()
    if (page.value) document.documentElement.style.removeProperty('--ui-shell-banner')
  })

  // A person who zooms in or turns the tablet keeps the keyboard's place: when the entry that had the
  // focus is drawn elsewhere now, its new self, else the entry of this page, gets it.
  watch(size, async () => {
    const from = document.activeElement
    if (!(from instanceof HTMLElement) || !from.closest('.ui-app-shell__frame, .ui-app-shell__tabs') || !shell.value?.contains(from)) return
    const href = from.getAttribute('href')
    await nextTick()
    if (from.isConnected && from.getClientRects().length > 0) return
    const entries = [...shell.value.querySelectorAll<HTMLElement>('.ui-app-shell__nav .ui-nav-entry')].filter(entry => entry.getClientRects().length > 0)
    ;(entries.find(entry => href && entry.getAttribute('href') === href) ?? entries.find(entry => entry.hasAttribute('data-current')) ?? entries[0])?.focus()
  })
  return { size, page, banner }
}

/** A banner with this attribute sticks under the top bar; the others scroll away with the page. */
const stays = '.ui-app-shell__banners [data-stays]'
