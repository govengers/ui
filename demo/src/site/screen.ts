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
/** The key beside Cmd or Ctrl on this keyboard. */
export const command = /Mac|iPhone|iPad/.test(navigator.platform) ? '\u2318' : 'Ctrl'
