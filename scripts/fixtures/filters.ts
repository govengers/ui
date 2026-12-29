// What the lists beside api.ts may be narrowed by, as livewire's generator writes it: see there.
import type { SearchableFilterDocument, SortTerm } from './runtime'
import type { FeedbackStatus, FeedbackType } from './types'

export type FeedbackCondition =
  | { field: 'id' | 'text' | 'about' | 'page' | 'createdByName'; op: 'eq' | 'ne'; value: string }
  | { field: 'type'; op: 'eq' | 'ne'; value: FeedbackType }
  | { field: 'status'; op: 'eq' | 'ne'; value: FeedbackStatus }
  | { field: 'priority'; op: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte'; value: number }
export type FeedbackFilter = SearchableFilterDocument<FeedbackCondition>
export type FeedbackSortTerm = SortTerm<'priority' | 'createdAt' | 'updatedAt'>
export type FeedbackDistinctField = 'type' | 'status'
