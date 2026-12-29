// Quiet for a while: until when, how long one can choose, and the way back. The menu of the person and the
// settings have the same.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { MenuItem } from '../../../../ui/Menu/Menu.vue'
import { useNow } from '../../../../ui/now'
import { useAct } from './act'
import { pauseNotifications, rulesOf } from './commands/settings'
import { beginsAfter, isPaused } from './derive/notify'
import { later, momentOf } from './time'
import type { Moment } from './types'
import { useWords } from './words'

export function usePause() {
  const { t } = useI18n()
  const { act } = useAct()
  const words = useWords()
  const now = useNow('minute')

  /** Until when they rest; undefined while they do not. */
  const until = computed(() => (isPaused(rulesOf(), now.value) ? rulesOf().pausedUntil : undefined))
  const pause = (moment: Moment): void => void act(t('chat.notifications.toast.paused', { time: words.by(moment) }), () => pauseNotifications({ until: moment }))
  const resume = (): void => void act(t('chat.notifications.toast.resumed'), () => pauseNotifications({ until: null }))
  /** Half an hour, an hour, or until one's hours begin again. */
  const items = computed<MenuItem[]>(() => {
    const moment = momentOf(now.value)
    return [later(moment, 30), later(moment, 60), beginsAfter(moment, rulesOf())!].map((time) => ({ label: t('chat.account.until', { time: words.by(time) }), action: 'pauseNotifications', run: () => pause(time) }))
  })
  /** The same as one entry of a larger menu; while they rest the way back. */
  const entry = computed<MenuItem>(() => (until.value === undefined
    ? { label: t('chat.account.pause'), icon: 'bell-off', items: items.value }
    : { label: t('chat.account.resume'), icon: 'bell', action: 'pauseNotifications', run: resume }))
  return { until, items, entry, resume }
}
