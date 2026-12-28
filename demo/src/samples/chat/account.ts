// The person at the foot of the frame: how others see you, when nothing may reach you, and how the
// application looks to you.
import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Account } from '../../../../ui/AppShell/AppShell.vue'
import { useSample } from '../sample'
import { setPresence } from './commands/settings'
import { personOf } from './derive/places'
import { usePause } from './pause'
import { state } from './state'
import { languages, useWords } from './words'

export function useAccount(): ComputedRef<Account> {
  const { t, locale } = useI18n()
  const { theme, shortcutsOpen } = useSample()
  const words = useWords()
  const { until, items: pauses } = usePause()
  const system = matchMedia('(prefers-color-scheme: dark)')

  return computed(() => {
    const me = personOf(state, state.me)
    const dark = theme.value === 'dark' || (theme.value === 'auto' && system.matches)
    const other = locale.value === 'de' ? 'en' : 'de'
    return {
      name: me.name,
      detail: until.value !== undefined ? t('chat.account.paused', { time: words.by(until.value) }) : me.status ?? t(`ui.${me.presence}`),
      menu: [
        me.presence === 'online'
          ? { label: t('chat.account.busy'), icon: 'circle-stop', action: 'setPresence', run: () => { setPresence({ presence: 'busy' }) } }
          : { label: t('chat.account.online'), icon: 'circle-check', action: 'setPresence', run: () => { setPresence({ presence: 'online' }) } },
        ...pauses.value,
        { label: t('chat.notifications.open'), icon: 'settings', to: { name: 'notifications' } },
        { label: '-' },
        { label: t(dark ? 'chat.account.light' : 'chat.account.dark'), icon: dark ? 'sun' : 'moon', run: () => { theme.value = dark ? 'light' : 'dark' } },
        { label: { en: 'English', de: 'Deutsch' }[other], icon: 'globe', run: () => { locale.value = languages[other] } },
        { label: t('chat.account.keys'), icon: 'circle-question-mark', run: () => { shortcutsOpen.value = true } },
      ],
    }
  })
}
