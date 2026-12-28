// A moment that is picked: its day and its time as two fields hold them, and what they say together.
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { dayOf, momentOf, timeOf } from '../time'
import type { Moment } from '../types'

export function useMoment() {
  const { t } = useI18n()
  const day = ref<string | null>(null)
  const time = ref<string | null>(null)
  return {
    day, time,
    set(moment: Moment): void {
      day.value = dayOf(moment)
      time.value = timeOf(moment)
    },
    /** The moment; what is over already is refused at the field with the time. */
    take(): Moment {
      const moment = `${day.value}T${time.value}:00.000`
      if (moment <= momentOf(Date.now())) throw Object.assign(new Error('past'), { fields: { time: t('chat.refused.past') } })
      return moment
    },
  }
}
