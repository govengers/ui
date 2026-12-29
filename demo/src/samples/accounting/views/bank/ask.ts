// The question about a line as far as somebody has written it, by line: another look at the proposal loses nothing.
import { reactive } from 'vue'
import type { Person } from '../../rules/types'
import { atReset } from '../../state/books'

export const begun = reactive<Record<string, { to?: Person; text?: string }>>({})
atReset(() => { for (const id of Object.keys(begun)) delete begun[id] })
