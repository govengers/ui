// The person at the foot of the frame: how others see you, when nothing may reach you, and how the
// application looks to you.
import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Account } from '../../../../ui/AppShell/AppShell.vue'
import { locales, useSample } from '../sample'
import { useAct } from './act'
import { setPresence } from './commands/settings'
import { personOf } from './derive/places'
import { usePause } from './pause'
import { state } from './state'
import { useWords } from './words'

export function useAccount(): ComputedRef<Account> {
  const { t, locale } = useI18n()
  const { theme, dark, shortcutsOpen } = useSample()
  const words = useWords()
  const { act } = useAct()
  const { until, entry: pause } = usePause()

  return computed(() => {
    const me = personOf(state, state.me)
    const other = locale.value === 'de' ? 'en' : 'de'
    return {
      name: me.name,
      detail: until.value !== undefined ? t('chat.account.paused', { time: words.by(until.value) }) : me.status ?? t(`ui.${me.presence}`),
      menu: [
        me.presence === 'online'
          ? { label: t('chat.account.busy'), icon: 'circle-stop', action: 'setPresence', run: () => void act(t('chat.account.isBusy'), () => setPresence({ presence: 'busy' })) }
          : { label: t('chat.account.online'), icon: 'circle-check', action: 'setPresence', run: () => void act(t('chat.account.isOnline'), () => setPresence({ presence: 'online' })) },
        pause.value,
        { label: t('chat.notifications.open'), icon: 'settings', to: { name: 'notifications' } },
        { label: '-' },
        { label: t(dark.value ? 'chat.account.light' : 'chat.account.dark'), icon: dark.value ? 'sun' : 'moon', run: () => { theme.value = dark.value ? 'light' : 'dark' } },
        { label: { en: 'English', de: 'Deutsch' }[other], icon: 'globe', run: () => { locale.value = locales[other] } },
        { label: t('chat.account.keys'), icon: 'circle-question-mark', run: () => { shortcutsOpen.value = true } },
      ],
    }
  })
}
