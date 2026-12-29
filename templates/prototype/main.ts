// The entry: the styles in their order, the texts of the pieces, the data, the router.
import { createApp, watchEffect } from 'vue'
import { createI18n } from 'vue-i18n'
import './ui/tokens.css'
import './ui/base.css'
import './ui/motion.css'
import './ui/fonts/%LOOK%.css'
import './ui/presets/%LOOK%.css'
import { messages } from './ui/messages'
import { installFeedbackBuffer } from './ui/blocks/FeedbackCapture/feedback'
import { pair } from './api/pair'
import { livePlugin } from './api/vue'
import App from './App.vue'
import { feedback } from './feedback'
import { createAppRouter } from './router'
import { isOpen } from './ui/stage'

// The last errors and failed requests, for a report somebody sends or speaks: before anything logs or fetches.
if (feedback.users || isOpen(feedback.commentary, true)) installFeedbackBuffer()

const i18n = createI18n({
  legacy: false,
  // With its region: `en-GB` writes 14 Jan, 14:30, `en-US` Jan 14, 2:30 PM, in every piece. The texts are those of `en` and `de`.
  locale: /^(en|de)\b/.test(navigator.language) ? navigator.language : 'en',
  fallbackLocale: 'en',
  // The texts of a page come with its folder's messages.ts; here are only the ui.* texts of the pieces.
  messages,
})

// What reads the page aloud goes by it.
watchEffect(() => { document.documentElement.lang = i18n.global.locale.value })

createApp(App).use(i18n).use(livePlugin(pair)).use(createAppRouter()).mount('#app')
