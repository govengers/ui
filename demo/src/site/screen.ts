// What the frame has to know of the screen in script: where CSS alone cannot decide.
import { ref } from 'vue'

function matches(query: string) {
  const media = matchMedia(query)
  const value = ref(media.matches)
  media.addEventListener('change', () => { value.value = media.matches })
  return value
}

/** The same width at which the pieces turn to their phone layout. */
export const phone = matches('(max-width: 48rem)')
/** So narrow that a picture of an application is that of a phone: on a tablet a whole screen of it can be read. */
export const small = matches('(max-width: 40rem)')
/** Where a column beside the text has no room. */
export const narrow = matches('(max-width: 64rem)')
/** Fingers: controls are larger. */
export const coarse = matches('(pointer: coarse)')
/** The system asks for less motion; whether the person said otherwise here says `motion`. */
export const still = matches('(prefers-reduced-motion: reduce)')
