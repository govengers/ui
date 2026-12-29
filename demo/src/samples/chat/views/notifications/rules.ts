// One place where the settings change, for the form and for what stands beside it: each change is in force
// at once, said in a toast and taken back with Undo.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAct } from '../../act'
import { rulesOf, setChannelLevel, setNotificationRule } from '../../commands/settings'
import { preview, toldWith } from '../../derive/notify'
import { state } from '../../state'
import type { Id, Level } from '../../types'
import { useWords } from '../../words'
import { useAloud } from './aloud'

export const levels = ['all', 'addressed', 'none'] as const satisfies readonly Level[]

export function useRules() {
  const { t } = useI18n()
  const { act } = useAct()
  const words = useWords()
  const { daysAloud, except } = useAloud()
  const rules = computed(rulesOf)
  const change = (text: string, rule: Parameters<typeof setNotificationRule>[0]): Promise<boolean> => act(text, () => setNotificationRule(rule))
  /** What was added to a list, or else what was taken out of it. */
  const news = <T>(before: readonly T[], after: readonly T[]): { value: T; added: boolean } | undefined => {
    const added = after.find((each) => !before.includes(each))
    const gone = before.find((each) => !after.includes(each))
    return added !== undefined ? { value: added, added: true } : gone !== undefined ? { value: gone, added: false } : undefined
  }

  const setAbout = (about: Level): void => void change(t(`chat.notifications.toast.about.${about === 'none' && except.value !== '' ? 'but' : about}`, { names: except.value }), { about })
  const setHours = (from: string, to: string): Promise<boolean> => change(t('chat.notifications.toast.hours', { from, to }), { hours: [from, to] })
  const setDays = (days: readonly number[]): void => void change(t('chat.notifications.toast.days', { days: daysAloud(days) }), { days: [...days].sort() })
  function setThrough(through: readonly Id[]): void {
    const is = news(rules.value.through, through)
    if (is) void change(t(`chat.notifications.toast.${is.added ? 'let' : 'letNot'}`, { name: words.who(is.value) }), { through })
  }
  const letThrough = (person: Id): void => setThrough([...rules.value.through, person])
  /** Nothing is chosen, and no channel says otherwise: then no word tells you anything. */
  const idle = computed(() => rules.value.about === 'none' && !Object.values(rules.value.levels).includes('addressed'))
  function setWords(listened: readonly string[]): void {
    const is = news(rules.value.words, listened)
    if (is) void change(t(`chat.notifications.toast.${!is.added ? 'wordNot' : idle.value ? 'wordIdle' : 'word'}`, { word: is.value }), { words: listened })
  }
  /** `null` gives the channel back to the general rule. True when it went through. */
  function setLevel(id: Id, level: Level | null): Promise<boolean> {
    const name = words.where(id)
    return act(level === null ? t('chat.notifications.toast.levelNot', { name }) : t('chat.notifications.toast.level', { name, level: t(`chat.about.level.${level}`) }), () => setChannelLevel({ id, level }))
  }

  /** What the settings would have done with the messages since the last visit. */
  const shown = computed(() => preview(state, rules.value))
  const told = computed(() => shown.value.now.length + shown.value.held.length)
  /** The price of each choice, before one makes it. */
  const prices = computed(() => Object.fromEntries(levels.map((about) => [about, toldWith(state, rules.value, about)])) as Record<Level, number>)

  return { rules, idle, shown, told, prices, setAbout, setHours, setDays, setThrough, letThrough, setWords, setLevel }
}
