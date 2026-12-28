// The entry: the styles in their order, the texts of the pieces, the data, the router.
import { createApp } from 'vue'
import { createI18n } from 'vue-i18n'
import './ui/tokens.css'
import './ui/base.css'
import './ui/motion.css'
import './ui/fonts/%LOOK%.css'
import './ui/presets/%LOOK%.css'
import { messages } from './ui/messages'
import { pair } from './api/pair'
import { livePlugin } from './api/vue'
import App from './App.vue'
import { createAppRouter } from './router'

const i18n = createI18n({
  legacy: false,
  locale: navigator.language.startsWith('de') ? 'de' : 'en',
  fallbackLocale: 'en',
  // The texts of a page come with its folder's messages.ts; here are only the ui.* texts of the pieces.
  messages,
})

createApp(App).use(i18n).use(livePlugin(pair)).use(createAppRouter()).mount('#app')
