// The text behind a changed file, before and after. A run keeps the counts; the texts are found by them, so
// the two can never tell different stories.
import { calendarFiles, changedIn, paymentFiles, refundFirst, revised } from '../data/files'
import type { FileChange, ReviewFile, Step } from '../model'
import { changeOf } from './lines'

const all = [refundFirst, ...paymentFiles, ...calendarFiles, ...Object.values(revised).flatMap(({ files }) => files)]
export const textOf = (change: FileChange): ReviewFile | undefined => all.find((file) => {
  const { name, added, removed } = changeOf(file)
  return name === change.name && added === change.added && removed === change.removed
})
/** What one step changed, with its lines; empty for one that changed nothing. */
export const changesIn = ({ run, done, state }: Step): readonly ReviewFile[] => (state === 'done' ? changedIn[`${run}: ${done}`] ?? [] : [])
