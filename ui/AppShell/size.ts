// How wide the shell itself is, not the screen: a shell shown in a frame (a preview, a page beside a
// chat) takes the form that fits there. And what sticks to its edges, told to the page.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'
import { scroller } from '../beyond'

/** phone: tabs at the bottom, up to 48rem. rail: names under icons, up to 64rem. wide: everything. */
export type ShellSize = 'phone' | 'rail' | 'wide'

const inRem = (width: number): number => width / (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16)
const sizeAt = (width: number): ShellSize => {
  const rem = inRem(width)
  return rem <= 48 ? 'phone' : rem <= 64 ? 'rail' : 'wide'
}
/** How many tabs the phone's bar has room for: 4rem each, so with enlarged letters there are fewer of them and none is cut or shrunk. */
const tabsAt = (width: number): number => Math.min(5, Math.max(3, Math.floor(inRem(width) / 4)))
/** From here on a page can spare a margin for its head and a table beside it still has its columns. */
const hasMargin = (width: number): boolean => inRem(width) >= 78

/**
 * The shell's form, whether it is the page itself, and the heights of the banner that stays and of the line at the foot.
 *
 * `room` is what its width has room for. `size` is what it draws: the same, unless the person has
 * folded the column, which then is the rail on a wide screen too. `foldable`: this layout has a
 * column to fold. `key`: where the browser keeps the wish.
 */
export function useShellSize(shell: Readonly<Ref<HTMLElement | null>>, foldable: () => boolean, key: string) {
  const room = ref<ShellSize>(sizeAt(window.innerWidth))
  const margin = ref(hasMargin(window.innerWidth))
  const most = ref(tabsAt(window.innerWidth))
  const folded = ref(stored(key))
  const canFold = computed(() => room.value === 'wide' && foldable())
  const size = computed<ShellSize>(() => canFold.value && folded.value ? 'rail' : room.value)
  function fold(): void {
    folded.value = !folded.value
    try { localStorage.setItem(key, folded.value ? 'yes' : 'no') } catch { /* A blocked storage only forgets. */ }
  }
  /** Not in a scroll box: only then its bars are the page's, and <html> hears of them. */
  const page = ref(true)
  const banner = ref(0)
  const foot = ref(0)
  let observer: ResizeObserver | undefined

  function measure(): void {
    const element = shell.value
    if (!element) return
    const width = element.offsetWidth || window.innerWidth
    room.value = sizeAt(width)
    margin.value = hasMargin(width)
    most.value = tabsAt(width)
    banner.value = element.querySelector<HTMLElement>(stays)?.offsetHeight ?? 0
    foot.value = element.querySelector<HTMLElement>(atFoot)?.offsetHeight ?? 0
  }
  /** Banners come and go inside the slot: the one that stays is observed when it is there. */
  function follow(): void {
    const element = shell.value
    if (!element || !observer) return
    observer.disconnect()
    observer.observe(element)
    for (const each of element.querySelectorAll(`${stays}, ${atFoot}`)) observer.observe(each)
    measure()
  }
  let changes: MutationObserver | undefined
  function attend(): void {
    const banners = shell.value?.querySelector('.ui-app-shell__banners')
    if (banners) changes?.observe(banners, { childList: true, subtree: true })
    follow()
  }
  onMounted(() => {
    const element = shell.value!
    for (let box = element.parentElement; box && box !== document.body; box = box.parentElement) {
      if (/auto|scroll|hidden/.test(getComputedStyle(box).overflowY)) page.value = false
    }
    observer = new ResizeObserver(measure)
    // The place of the banners is there from the first one on, so what it stands in is watched as well.
    changes = new MutationObserver(attend)
    changes.observe(element.querySelector('.ui-app-shell__body')!, { childList: true })
    attend()
  })
  const told = { '--ui-shell-banner': banner, '--ui-shell-foot': foot }
  watch([banner, foot, page], () => {
    if (page.value) for (const [name, height] of Object.entries(told)) document.documentElement.style.setProperty(name, `${height.value}px`)
  })
  onBeforeUnmount(() => {
    observer?.disconnect()
    changes?.disconnect()
    if (page.value) for (const name of Object.keys(told)) document.documentElement.style.removeProperty(name)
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
  // What sticks (data-sticks) is on the screen already. A browser scrolls to where it would stand if it
  // did not, and before it says that the focus moved: the page ran to its top for a Button of the top
  // bar, to its end for one of the phone's tabs. So the last place is kept, and taken again: as it is when a press or
  // a key begins, for the page says a frame late that it has scrolled, and a press on Save would throw it back.
  let box: Element | null = null
  let place = 0
  const keep = (): void => { place = box?.scrollTop ?? 0 }
  const begins = ['pointerdown', 'keydown'] as const
  onMounted(() => {
    box = scroller(shell.value!) ?? document.scrollingElement
    ;(box === document.scrollingElement ? window : box)?.addEventListener('scroll', keep, { passive: true })
    for (const type of begins) window.addEventListener(type, keep, true)
    keep()
  })
  onBeforeUnmount(() => {
    box?.removeEventListener('scroll', keep)
    window.removeEventListener('scroll', keep)
    for (const type of begins) window.removeEventListener(type, keep, true)
  })
  function onFocusin(event: FocusEvent): void {
    if (box && box.scrollTop !== place && (event.target as Element).closest('[data-sticks], [data-stays]')) box.scrollTo({ top: place, behavior: 'instant' })
  }
  return { onFocusin, size, room, margin, most, page, banner, foot, canFold, folded, fold }
}

function stored(key: string): boolean {
  try { return localStorage.getItem(key) === 'yes' } catch { return false }
}

/** A banner with this attribute sticks under the top bar; the others scroll away with the page. */
const stays = '.ui-app-shell__banners [data-stays]'
/** One with this attribute is the last line of the page: what else sticks to the lower edge of the screen stands on it. */
const atFoot = '.ui-app-shell__banners [data-foot]'
