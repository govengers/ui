// What a picture hides, measured in the page itself: content that a parent cuts or that lies outside
// the screen where nobody can scroll to it, text cut with an ellipsis, text too small to read, and a
// page that is empty or says "not found". `inspect` runs inside the browser (Playwright sends its
// source), so it uses nothing from this module; the test runs it in jsdom with boxes of its own.

/** Things on one side of one parent (or of the screen) that cannot be seen. */
export interface Cut { by: string; side: 'left' | 'right' | 'top' | 'bottom'; px: number; count: number; what: string[] }

export interface Inspection {
  /** Why this is not the page that was asked for: nothing in it, or "not found". */
  missing?: string
  /** Pixels the document is wider than the screen, and what sticks out. */
  overflow: number
  wide: string[]
  cut: Cut[]
  /** Text cut with an ellipsis and no `title` that says it whole. */
  ellipsis: string[]
  /** Text under 12 px. */
  small: string[]
  /** Buttons without room: their words stand on three lines or more. */
  squeezed: string[]
  /** Frames on the page; their content is not looked into. */
  frames: number
}

export function inspect(): Inspection {
  const root = document.documentElement
  const screen = { left: 0, top: 0, right: root.clientWidth, bottom: root.clientHeight }
  const styles = new Map<Element, CSSStyleDeclaration>()
  const styleOf = (element: Element): CSSStyleDeclaration => {
    const style = styles.get(element) ?? getComputedStyle(element)
    styles.set(element, style)
    return style
  }
  const short = (text: string): string => { const line = text.replace(/\s+/g, ' ').trim(); return line.length > 40 ? `${line.slice(0, 39)}…` : line }
  const describe = (element: Element): string => {
    const name = [...element.classList].find(each => !each.startsWith('data-v-'))
    return `${element.localName}${element.id ? `#${element.id}` : name ? `.${name}` : ''}`
  }
  const inTopLayer = (element: Element): boolean => { try { return element.matches(':popover-open, dialog:modal') } catch { return false } }
  const push = (list: string[], text: string, most: number): void => { if (text && list.length < most && !list.includes(text)) list.push(text) }

  /** Text by its lines, and everything that is drawn without text. */
  const replaced = 'img, svg, canvas, video, iframe, input:not([type=hidden]), select, textarea'
  const content: { element: Element; name: string; text: boolean; box: DOMRect; line: number }[] = []
  const visible = (element: Element): boolean => element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const element = node.parentElement!
    if (!node.textContent!.trim() || element.closest('script, style, noscript, template, title, option, svg, select, textarea') || !visible(element)) continue
    const range = document.createRange()
    range.selectNodeContents(node)
    const box = range.getBoundingClientRect()
    if (box.width > 0 && box.height > 0) content.push({ element, name: `"${short(node.textContent!)}"`, text: true, box, line: range.getClientRects()[0]?.height ?? box.height })
  }
  for (const element of document.body.querySelectorAll(replaced)) {
    if (element.parentElement?.closest('svg') || !visible(element)) continue
    const box = element.getBoundingClientRect()
    if (box.width === 0 || box.height === 0) continue
    // A drawing that says nothing (a pattern, a leading icon) may run out of its frame.
    if (element.closest('[aria-hidden="true"]') && element.localName !== 'iframe') continue
    const label = element.getAttribute('aria-label') ?? element.getAttribute('title') ?? element.getAttribute('alt') ?? element.getAttribute('name')
    content.push({ element, name: label ? `${element.localName} "${short(label)}"` : describe(element), text: false, box, line: box.height })
  }

  const cuts = new Map<string, Cut>()
  const cut = (by: string, side: Cut['side'], px: number, what: string): void => {
    const known = cuts.get(`${by} ${side}`) ?? { by, side, px: 0, count: 0, what: [] }
    known.px = Math.max(known.px, Math.round(px))
    known.count += 1
    push(known.what, what, 3)
    cuts.set(`${by} ${side}`, known)
  }

  for (const { element, name, text, box, line } of content) {
    let { left, right, top, bottom } = box
    let across = true
    let down = true
    let free = false
    let fixed = false
    let anchored = false
    const skipLink = element.closest('a[href^="#"]') !== null
    // A vertical cut counts from a quarter of a line on: a tight line height trims the empty top of a glyph box.
    const slack = Math.max(2, line / 4)
    for (let parent: Element | null = element; parent && parent !== document.body && parent !== root; parent = parent.parentElement) {
      const style = styleOf(parent)
      const own = parent === element && !text
      // An absolute box is cut only from its containing block up.
      if (free && style.position === 'static' && style.transform === 'none') continue
      free = style.position === 'absolute'
      if (!own && (across || down)) {
        const clip = parent.getBoundingClientRect()
        const scroller = (overflow: string): boolean => overflow === 'auto' || overflow === 'scroll'
        const cutter = (overflow: string): boolean => overflow === 'hidden' || overflow === 'clip'
        // The visually hidden pattern, and a panel folded to nothing: hidden on purpose.
        // A skip link waits outside its frame until it has the focus.
        const folded = clip.width <= 1 || clip.height <= 1 || style.clip === 'rect(0px, 0px, 0px, 0px)' || (skipLink && (bottom <= clip.top || right <= clip.left))
        if (folded && (cutter(style.overflowX) || cutter(style.overflowY) || style.clip === 'rect(0px, 0px, 0px, 0px)')) { across = down = false; break }
        if (across && scroller(style.overflowX)) {
          if (left < clip.left - 1 && parent.scrollLeft <= 0 && style.direction !== 'rtl') cut(describe(parent), 'left', clip.left - left, name)
          if (left >= clip.right || right <= clip.left) across = down = false
          left = Math.max(left, clip.left); right = Math.min(right, clip.right)
        } else if (across && cutter(style.overflowX) && (right > clip.right + 1 || left < clip.left - 1)) {
          if (!(text && style.textOverflow === 'ellipsis')) {
            if (right > clip.right + 1) cut(describe(parent), 'right', right - clip.right, name)
            else cut(describe(parent), 'left', clip.left - left, name)
          }
          across = down = false
        }
        if (down && scroller(style.overflowY)) {
          // Centred and too high: no scrolling leads above the start. A list that begins at its end goes up from there.
          if (top < clip.top - slack && parent.scrollTop === 0 && !style.flexDirection.endsWith('column-reverse')) cut(describe(parent), 'top', clip.top - top, name)
          if (top >= clip.bottom || bottom <= clip.top) across = down = false
          top = Math.max(top, clip.top); bottom = Math.min(bottom, clip.bottom)
        } else if (down && cutter(style.overflowY) && (bottom > clip.bottom + slack || top < clip.top - slack)) {
          const clamped = !['', 'none'].includes(style.getPropertyValue('-webkit-line-clamp'))
          if (!clamped) {
            if (bottom > clip.bottom + slack) cut(describe(parent), 'bottom', bottom - clip.bottom, name)
            else cut(describe(parent), 'top', clip.top - top, name)
          }
          across = down = false
        }
      }
      if (style.position === 'fixed' || inTopLayer(parent)) {
        fixed = true
        // An anchored panel follows its trigger: scrolling the page brings it in as far as the page goes.
        anchored = parent.hasAttribute('popover')
        break
      }
    }
    if (skipLink && (bottom <= 0 || right <= 0)) continue
    const documentScrolls = root.scrollWidth > root.clientWidth + 1 && !['hidden', 'clip'].includes(styleOf(root).overflowX) && !['hidden', 'clip'].includes(styleOf(document.body).overflowX)
    if (across && right > screen.right + 1 && (fixed || !documentScrolls)) cut('the screen', 'right', right - screen.right, name)
    else if (across && left < screen.left - 1 && (fixed || scrollX <= 0)) cut('the screen', 'left', screen.left - left, name)
    const lowest = anchored ? Math.max(screen.bottom, root.scrollHeight - scrollY) : screen.bottom
    const highest = anchored ? -scrollY : screen.top
    if (fixed && down && bottom > lowest + slack) cut('the screen', 'bottom', bottom - lowest, name)
    else if (fixed && down && top < highest - slack) cut('the screen', 'top', highest - top, name)
  }

  const overflow = Math.max(0, root.scrollWidth - root.clientWidth)
  const wide: string[] = []
  const ellipsis: string[] = []
  const small: string[] = []
  for (const element of document.body.querySelectorAll<HTMLElement>('*')) {
    if (overflow > 0 && wide.length < 3) {
      const sticksOut = (each: Element): boolean => each.getBoundingClientRect().right + scrollX > root.clientWidth + 1
      if (sticksOut(element) && !(element.parentElement !== document.body && sticksOut(element.parentElement!)) && visible(element)) push(wide, describe(element), 3)
    }
    // A title that says the same words whole; one of the section around them says nothing about them.
    if (element.closest('[title]')?.getAttribute('title')?.includes(element.textContent!.trim())) continue
    const style = styleOf(element)
    const clamped = !['', 'none'].includes(style.getPropertyValue('-webkit-line-clamp')) && element.scrollHeight > element.clientHeight + 1
    if (clamped || (style.textOverflow === 'ellipsis' && element.scrollWidth > element.clientWidth + 1 && visible(element))) push(ellipsis, short(element.textContent!), 8)
  }
  for (const { element, name, text } of content) if (text && Number.parseFloat(styleOf(element).fontSize) < 11.9) push(small, name, 5)
  const squeezed: string[] = []
  for (const { element, name, text, box, line } of content) if (text && element.closest('.ui-button__label') && box.height > 2.6 * line) push(squeezed, name, 5)

  const main = document.querySelector('main') ?? document.body
  const inside = content.filter(({ element }) => main.contains(element) && !element.closest('article.demo > :is(header, h1)'))
  const said = inside.filter(({ text }) => text).map(({ element }) => element.textContent!.trim()).join(' ').replace(/\s+/g, ' ')
  const missing = inside.length === 0
    ? `nothing to see in ${describe(main)}`
    // The 404 pages of the site and of the samples go on with what may have been meant.
    : /^(there is no page at this address|unter dieser adresse gibt es keine seite)/i.test(said) || said.length < 240 && /\bnot found\b|\bno demo named\b|\bdoes not exist\b|\b404\b|\bnicht gefunden\b|\bgibt es nicht\b/i.test(said) ? `the page says "${short(said)}"` : undefined
  return { ...(missing ? { missing } : {}), overflow, wide, cut: [...cuts.values()].sort((a, b) => b.px - a.px), ellipsis, small, squeezed, frames: document.querySelectorAll('iframe').length }
}
