// saving: how one value of a DescriptionList is sent, for the field and for the list of choices.
import { computed, ref, watch, type ComputedRef, type Ref } from 'vue'
import { useSubmit } from '../submit'
import type { Description } from './DescriptionList.vue'

export type Save = (key: string, value: string) => Promise<unknown>

export interface Saving {
  /** True when it went through and the new value is there. */
  send: (value: string) => Promise<boolean>
  busy: Readonly<Ref<boolean>>
  /** Why it was refused; empty while nothing was. */
  problem: ComputedRef<string>
  forget: () => void
}

/** The new value often comes as a push, a moment after the answer: so long the old one would show again, in ms. */
const onItsWay = 600

export function useSaving(item: () => Description, save: () => Save): Saving {
  /** What the server said about this value; anything else is in `error`. */
  const refused = ref('')
  let sending = ''
  const { submit, busy, error, clear } = useSubmit(async () => {
    const { key, value } = item()
    try {
      await save()(key, sending)
    } catch (failure) {
      refused.value = (failure as { fields?: Record<string, string> } | null)?.fields?.[key] ?? ''
      throw failure
    }
    await arrival(value)
  })

  function arrival(before: Description['value']): Promise<void> {
    return new Promise((resolve) => {
      if (item().value !== before) return resolve()
      const end = (): void => {
        stop()
        clearTimeout(timer)
        resolve()
      }
      const stop = watch(() => item().value, end)
      const timer = setTimeout(end, onItsWay)
    })
  }
  function forget(): void {
    refused.value = ''
    if (error.value) clear()
  }

  return {
    send: (value) => {
      sending = value
      refused.value = ''
      return submit()
    },
    busy,
    problem: computed(() => refused.value || error.value),
    forget,
  }
}
