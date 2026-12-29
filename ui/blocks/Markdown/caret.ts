// Where a letter of a text field stands on the screen: a field does not say, so its text is laid out
// once more in a box that looks the same and is out of sight.
import type { Box } from '../../place'

const looks = ['direction', 'fontFamily', 'fontSize', 'fontStyle', 'fontWeight', 'fontVariantNumeric', 'letterSpacing', 'lineHeight', 'tabSize', 'textAlign', 'textIndent', 'textTransform', 'wordSpacing', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft'] as const

/** A letter's place in the text, in px from the corner of the unscrolled field. */
export interface CaretPlace { left: number; top: number; height: number }

export function caretPlace(field: HTMLTextAreaElement, at: number): CaretPlace {
  const twin = document.createElement('div')
  const style = getComputedStyle(field)
  for (const look of looks) twin.style[look] = style[look]
  Object.assign(twin.style, { position: 'absolute', visibility: 'hidden', whiteSpace: 'pre-wrap', overflowWrap: 'break-word', width: `${field.clientWidth}px`, insetBlockStart: '0', insetInlineStart: '0' })
  const mark = document.createElement('span')
  mark.textContent = '\u200b'
  twin.append(field.value.slice(0, at), mark, field.value.slice(at))
  document.body.append(twin)
  const [outer, inner] = [twin.getBoundingClientRect(), mark.getBoundingClientRect()]
  twin.remove()
  return { left: inner.left - outer.left, top: inner.top - outer.top, height: inner.height }
}

/** The same place on the screen; scrolled past the edge of the field it stands at the edge. */
export function onScreen(field: HTMLTextAreaElement, { left, top, height }: CaretPlace): Box {
  const box = field.getBoundingClientRect()
  return { left: box.left + field.clientLeft + left - field.scrollLeft, top: Math.min(Math.max(box.top + field.clientTop + top - field.scrollTop, box.top), box.bottom - height), width: 0, height }
}
