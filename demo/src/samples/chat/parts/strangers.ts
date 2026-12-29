// The messages under which somebody has said that the person they named need not be added.
import { reactive } from 'vue'
import type { Id } from '../types'

export const left = reactive(new Set<Id>())
