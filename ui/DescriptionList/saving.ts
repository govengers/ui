// saving: how one value of a DescriptionList is sent, for the field and for the list of choices.
import { computed, ref, watch, type ComputedRef, type Ref } from 'vue'
import { useSubmit } from '../submit'
import type { Description } from './DescriptionList.vue'

export type Save = (key: string, value: string) => Promise<unknown>

/**
 * What was typed and could not be saved yet, by record and value: somebody who went to the next record with a
 * refused field open finds it as it was left. Gone with the page.
 */
export const drafts = new Map<string, string>()

export interface Saving {
  /** True when it went through and the new value is there. */
  send: (value: string) => Promise<boolean>
  busy: Readonly<Ref<boolean>>
  /** Why it was refused; empty while nothing was. */
  problem: ComputedRef<string>
  forget: () => void
}

/** The new value often comes as a push after the answer. Shown before, the old one would look as if nothing was saved. So long it is waited for, in ms. */
const onItsWay = 3000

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
