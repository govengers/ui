// The document around a sample application: the bar and the frame. It has no router: its address
// follows the application's (SampleFrame.vue).
import { createApp } from 'vue'
import { createI18n } from 'vue-i18n'
import { messages } from '../../../ui/messages'
import { ready } from '../presets'
import type { Place } from './address'
import type { SampleEntry } from './sample'
import SampleFrame from './SampleFrame.vue'

export async function start(entry: SampleEntry, place: Place): Promise<void> {
  document.title = entry.name
  const app = createApp(SampleFrame, { entry, place }).use(createI18n({ legacy: false, locale: 'en', messages: { en: messages.en } }))
  await ready
  app.mount('#app')
}
