// The look on the page of a look with what the person set on top of it. The choice is in the address,
// so a link brings a colleague to the same result; the page itself wears it while it is open.
import { computed, onBeforeUnmount, watch, watchEffect, type ComputedRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { readTokens } from '../../../../scripts/contrast-core'
import { fontsOf } from './letters'
import { block, hexOf, leadingOf, nearest, ownTokens, readable, verdict, type Choice, type Verdict } from './own'
import { defaults, presetCss, tokensOf } from './presets'

export interface Own {
  choice: ComputedRef<Choice>
  set: (change: Choice) => void
  /** The tokens of the look alone, and with the choice on top. */
  look: ComputedRef<Map<string, string>>
  tokens: ComputedRef<Map<string, string>>
  /** The block to copy; empty while nothing is set. */
  css: ComputedRef<string>
  /** The same for a document that wears it: over any preset, with the letters it needs. */
  worn: ComputedRef<string>
  /** The page around it wears the choice, too: not a colour in which its own links could not be read. */
  plain: ComputedRef<boolean>
  verdict: ComputedRef<Verdict>
  /** The nearest colour that can be read, when the picked one cannot. */
  better: ComputedRef<string | undefined>
}

export function useOwn(look: () => string): Own {
  const route = useRoute()
  const router = useRouter()
  const text = (key: string): string | undefined => (typeof route.query[key] === 'string' ? (route.query[key] as string) : undefined)
  const choice = computed<Choice>(() => {
    const colour = /^[0-9a-f]{6}$/i.test(text('colour') ?? '') ? `#${text('colour')!.toLowerCase()}` : undefined
    const radius = /^\d{1,2}$/.test(text('radius') ?? '') ? Math.min(Number(text('radius')), 20) : undefined
    return { colour, radius, face: text('face') && tokensOf(text('face')!).size > 0 && text('face') !== look() ? text('face') : undefined }
  })
  const set = (change: Choice): void => {
    const next = { ...choice.value, ...change }
    void router.replace({ query: { ...route.query, colour: next.colour?.slice(1), radius: next.radius === undefined ? undefined : String(next.radius), face: next.face } })
  }

  const own = computed(() => ownTokens(tokensOf(look()), choice.value, choice.value.face ? tokensOf(choice.value.face) : undefined))
  const css = computed(() => block(own.value))
  const whole = computed(() => `${defaults}\n${presetCss(look())}\n${css.value}`)
  const tokens = computed(() => (css.value ? readTokens(whole.value) : tokensOf(look())))
  const result = computed(() => verdict(whole.value))
  const dress = (tokens: string): string => {
    if (!tokens) return ''
    const letters = choice.value.face ? fontsOf(choice.value.face) : undefined
    return `${letters ? `@import url("${letters}");\n` : ''}${tokens.replace(':root', ':root:root')}`
  }
  const worn = computed(() => dress(css.value))
  const plain = computed(() => choice.value.colour !== undefined && result.value.failing.length > 0)
  const better = computed(() => {
    const { colour } = choice.value
    if (!colour || result.value.failing.length === 0) return undefined
    const { face } = choice.value
    const passes = (next: string): boolean => verdict(`${defaults}\n${presetCss(look())}\n${block(ownTokens(tokensOf(look()), { ...choice.value, colour: next }, face ? tokensOf(face) : undefined))}`).failing.length === 0
    const next = nearest(readable(tokensOf(look()), colour), passes)
    return next === colour ? undefined : next
  })

  const sheet = document.createElement('style')
  watchEffect(() => {
    const { radius, face } = choice.value
    sheet.textContent = plain.value ? dress(block(ownTokens(tokensOf(look()), { radius, face }, face ? tokensOf(face) : undefined))) : worn.value
  })
  document.head.append(sheet)
  onBeforeUnmount(() => sheet.remove())
  // Another look: the corners and the face were chosen for the first one, the colour is the person's.
  watch(look, () => { if (choice.value.radius !== undefined || choice.value.face) set({ radius: undefined, face: undefined }) })
  return { choice, set, look: computed(() => tokensOf(look())), tokens, css, worn, plain, verdict: result, better }
}

export const startColour = (tokens: Map<string, string>): string => hexOf(tokens, leadingOf(tokens), 'light')
