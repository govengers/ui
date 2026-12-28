// The person at the foot of the frame: how others see you, when nothing may reach you, and how the
// application looks to you.
import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Account } from '../../../../ui/AppShell/AppShell.vue'
import type { MenuItem } from '../../../../ui/Menu/Menu.vue'
import { useNow } from '../../../../ui/now'
import { useSample } from '../sample'
import { pauseNotifications, rulesOf, setPresence } from './commands/settings'
import { isPaused } from './derive/notify'
import { personOf } from './derive/places'
import { state } from './state'
import { dayAt, later, momentOf } from './time'
import { languages, useWords } from './words'

export function useAccount(): ComputedRef<Account> {
  const { t, locale } = useI18n()
  const { theme, shortcutsOpen } = useSample()
  const words = useWords()
  const now = useNow('minute')
  const system = matchMedia('(prefers-color-scheme: dark)')

  return computed(() => {
    const me = personOf(state, state.me)
    const rules = rulesOf()
    const rests = isPaused(rules, now.value)
    const pause = (until: string): MenuItem => ({ label: t('chat.account.pause', { time: words.by(until) }), icon: 'bell-off', action: 'pauseNotifications', run: () => { pauseNotifications({ until }) } })
    const moment = momentOf(now.value)
    const dark = theme.value === 'dark' || (theme.value === 'auto' && system.matches)
    const other = locale.value === 'de' ? 'en' : 'de'
    return {
      name: me.name,
      detail: rests ? t('chat.account.paused', { time: words.by(rules.pausedUntil!) }) : me.status ?? t(`ui.${me.presence}`),
      menu: [
        me.presence === 'online'
          ? { label: t('chat.account.busy'), icon: 'circle-stop', action: 'setPresence', run: () => { setPresence({ presence: 'busy' }) } }
          : { label: t('chat.account.online'), icon: 'circle-check', action: 'setPresence', run: () => { setPresence({ presence: 'online' }) } },
        ...(rests
          ? [{ label: t('chat.account.resume'), icon: 'bell', action: 'pauseNotifications', run: () => { pauseNotifications({ until: null }) } } satisfies MenuItem]
          : [pause(later(moment, 60)), pause(dayAt(moment, 1, rules.hours[0]))]),
        { label: '-' },
        { label: t(dark ? 'chat.account.light' : 'chat.account.dark'), icon: dark ? 'sun' : 'moon', run: () => { theme.value = dark ? 'light' : 'dark' } },
        { label: { en: 'English', de: 'Deutsch' }[other], icon: 'globe', run: () => { locale.value = languages[other] } },
        { label: t('chat.account.keys'), icon: 'circle-question-mark', run: () => { shortcutsOpen.value = true } },
      ],
    }
  })
}
