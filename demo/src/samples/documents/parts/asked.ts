// What a dialog is about, as it was when the dialog was opened. The rows behind it go on changing: a colleague
// takes the question back, a newer version comes. What is being written stays on the screen and stays about the
// one it was begun for; whether that still holds is for the server to say.
import { shallowRef, watch, type Ref, type ShallowRef } from 'vue'

export function useAsked<T>(now: () => T | undefined, open: Ref<boolean>): Readonly<ShallowRef<T | undefined>> {
  const asked = shallowRef<T>()
  watch([now, open], ([what, is], [, was]) => { if (!is || !was || asked.value === undefined) asked.value = what }, { immediate: true, flush: 'sync' })
  return asked
}
