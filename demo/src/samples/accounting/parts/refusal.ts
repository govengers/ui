// Why a form was refused is about what it held then: "9.72 of this payment are still left." goes with the
// change that puts it right, and does not stand beside the new figures until the button is pressed again.
import { watch } from 'vue'
import type { Submission } from '../../../../../ui/submit'

/** `holds`: what the form would send as it stands. */
export function forgetsRefusal({ busy, error, clear }: Submission, holds: () => unknown): void {
  watch(() => JSON.stringify(holds()), () => { if (error.value !== '' && !busy.value) clear() }, { flush: 'sync' })
}
