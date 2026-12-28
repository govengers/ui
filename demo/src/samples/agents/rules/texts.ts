// The text behind a changed file, before and after. A run keeps the counts; the texts are found by them, so
// the two can never tell different stories.
import { calendarFiles, paymentFiles, refundFirst } from '../data/files'
import type { FileChange, ReviewFile } from '../model'
import { changeOf } from './lines'

const all = [refundFirst, ...paymentFiles, ...calendarFiles]
export const textOf = (change: FileChange): ReviewFile | undefined => all.find((file) => {
  const { name, added, removed } = changeOf(file)
  return name === change.name && added === change.added && removed === change.removed
})
