// What the dock says to a screen reader (D109): one polite region that says Thinking, each new
// step the agent runs, each finished answer and each request for approval once. The log itself is
// silent, or a streamed answer is read out push by push.
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { announce, thinking, type ChatMessage } from './dock'

export interface AnnounceOptions {
  messages: () => readonly ChatMessage[]
  /** The step the agent runs now, in words. */
  activity: () => string | undefined
  /** What an approval asks for, or why its write failed. */
  request: () => string | undefined
  /** The thread is read: the first settled one is the baseline, nobody wants the history read out. */
  settled: () => boolean
  log: () => HTMLElement | null
}

export function useAnnounce(options: AnnounceOptions) {
  const { t } = useI18n()
  const said = ref('')
  let before: readonly ChatMessage[] | undefined
  let step: string | undefined
  let asked: string | undefined

  /** The message as rendered: the markdown source would be read with its asterisks. */
  function spoken(id: string): string {
    const parts = options.log()?.querySelectorAll(`[data-message="${CSS.escape(id)}"] [data-spoken]`) ?? []
    return [...parts].map(part => {
      const copy = part.cloneNode(true) as Element
      // textContent knows neither: the words around a line break would run into one, an image would be silent.
      for (const gap of copy.querySelectorAll('br, img')) gap.replaceWith(` ${gap.getAttribute('alt') ?? ''} `)
      return copy.textContent?.replace(/\s+/g, ' ').trim()
    }).join(' ')
  }

  // After the render, so the new text is in the log.
  watch([options.messages, options.activity, options.request, options.settled], ([now, activity, request, settled]) => {
    const previous = before
    const lastStep = step
    step = activity
    const lastRequest = asked
    asked = request
    before = settled ? now : undefined
    if (!settled || previous === undefined) return
    const answer = announce(previous, now)
    const news = [answer && spoken(answer.id), request === lastRequest ? undefined : request].filter(part => part)
    if (news.length > 0) said.value = news.join(' ')
    else if (activity !== undefined && activity !== lastStep) said.value = activity
    else if (activity === undefined && thinking(now) && !thinking(previous)) said.value = t('ui.thinking')
  }, { immediate: true, flush: 'post' })

  return said
}
