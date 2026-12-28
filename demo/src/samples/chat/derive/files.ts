// Files: where they were posted, which version is valid, what they take.
import type { FileItem, Id, Message, State } from '../types'
import { byTime, isMine } from './places'

/** The files of the workspace you can see, the newest first. */
export const filesOf = (state: State): FileItem[] =>
  Object.values(state.files).filter((file) => file.workspace === state.workspace && (file.from === state.me || postedIn(state, file.id).length > 0)).sort((one, other) => -byTime(one, other))

/** The messages that carry a file, in conversations that are yours, the oldest first. */
export const postedIn = (state: State, file: Id): Message[] =>
  Object.values(state.messages).filter((message) => message.deletedAt === undefined && message.files?.includes(file) && isMine(state, message.in)).sort(byTime)

/** The newer version, when there is one: this one is not valid any more. */
export const replacedBy = (state: State, file: Id): FileItem | undefined => Object.values(state.files).find((each) => each.replaces === file)
/** Older versions, the newest first. */
export function olderThan(state: State, file: FileItem): FileItem[] {
  const before = file.replaces === undefined ? undefined : state.files[file.replaces]
  return before === undefined ? [] : [before, ...olderThan(state, before)]
}
/** "D" of HM-204_floor-plan_rev-D.pdf. */
export const revisionOf = (file: FileItem): string | undefined => /_rev-([\p{L}\d]+)\.\w+$/u.exec(file.name)?.[1]

export const bytesOf = (file: FileItem): number => file.tenths * 1024 * 1024 / 10
/** Megabytes with one decimal, added in tenths. */
export const megabytesOf = (files: readonly FileItem[]): number => files.reduce((sum, { tenths }) => sum + tenths, 0) / 10
