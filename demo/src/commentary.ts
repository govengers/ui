// The site is a product like the ones that are made with it: whoever works on the collection speaks their
// feedback into it, on every page, in every sample. Always there with `just demo`; on the published site
// after ?commentary in the address, on this device until ?commentary=0.
import { stage } from '../../ui/stage'

const key = 'demo.commentary'

function asked(): boolean {
  const said = new URLSearchParams(location.search).get('commentary')
  try {
    if (said !== null) localStorage.setItem(key, said === '0' ? '' : '1')
    return Boolean(localStorage.getItem(key))
  } catch { return said !== null && said !== '0' }
}

/** An application of its own, beside whatever this document shows. In a frame the page around it has it. */
export async function offerCommentary(): Promise<void> {
  if (window.parent !== window || !(asked() || stage === 'dev')) return
  const [{ createApp }, { createI18n }, { default: Commentary }, { messages }, { feedbackBuffer, installFeedbackBuffer }] = await Promise.all([
    import('vue'), import('vue-i18n'), import('../../ui/blocks/Commentary/Commentary.vue'), import('../../ui/messages'), import('../../ui/blocks/FeedbackCapture/feedback'),
  ])
  installFeedbackBuffer()
  const root = document.body.appendChild(document.createElement('div'))
  createApp(Commentary, { app: 'govengers/ui', problems: () => feedbackBuffer()?.entries() ?? [] }).use(createI18n({ legacy: false, locale: 'en', fallbackLocale: 'en', messages })).mount(root)
}
