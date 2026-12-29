// The faces of every look, for a name or a sample set in its own letters. The declarations are a
// few kilobytes; a font file is fetched only for a text that is shown in it, and on the looks page
// the applications have fetched it already.
import { shallowRef } from 'vue'
import { brandLooks } from '../../presets'
import { tokensOf } from './presets'

const sheets = import.meta.glob<string>('../../../../ui/fonts/*.css', { query: '?url', import: 'default', eager: true })
const added = new Set<string>()

/** The address of the stylesheet that declares the faces of a look. */
export const fontsOf = (look: string): string | undefined => sheets[`../../../../ui/fonts/${brandLooks.find((each) => each.preset === look)?.fonts ?? look}.css`]

export function useLetters(looks: readonly string[]): { ready: Readonly<{ value: boolean }>; load: () => void } {
  const ready = shallowRef(false)
  function load(): void {
    if (ready.value) return
    for (const look of looks) {
      const href = fontsOf(look)
      if (!href || added.has(href)) continue
      added.add(href)
      const link = document.createElement('link')
      link.rel = 'stylesheet'
      link.href = href
      document.head.append(link)
    }
    ready.value = true
  }
  return { ready, load }
}

/** A heading in the letters of a look, whatever look the page wears. */
export function headingOf(look: string): Record<string, string> {
  const tokens = tokensOf(look)
  const value = (name: string): string => {
    const raw = tokens.get(name) ?? ''
    const other = /^var\((--[\w-]+)\)$/.exec(raw)
    return other ? value(other[1]!) : raw
  }
  return { fontFamily: value('--ui-font-display'), fontWeight: value('--ui-weight-display'), letterSpacing: value('--ui-tracking-display') }
}
