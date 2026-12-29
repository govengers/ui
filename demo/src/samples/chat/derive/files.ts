// Files: where they were posted, which version is valid, what they take.
import type { Channel, FileItem, FileKind, Id, Message, Moment, Person, State } from '../types'
import { byTime, isChannel, isMine, personOf } from './places'
import { allows, holds } from './text'

/** The files of the workspace you can see, the newest first. One that was taken in and not posted yet is none. */
export const filesOf = (state: State): FileItem[] =>
  Object.values(state.files).filter((file) => file.workspace === state.workspace && postedIn(state, file.id).length > 0).sort((one, other) => -byTime(one, other))

/** The files a message brings: what was attached to it, and what was shown in the talk it stands for. */
export const filesOfMessage = ({ files = [], call }: Pick<Message, 'files' | 'call'>): Id[] => [...new Set([...files, ...(call?.files ?? [])])]

/** The messages that carry a file, in conversations that are yours, the oldest first. */
export const postedIn = (state: State, file: Id): Message[] =>
  Object.values(state.messages).filter((message) => message.deletedAt === undefined && filesOfMessage(message).includes(file) && isMine(state, message.in)).sort(byTime)

/** A message carries it. Whoever deletes the only one takes the file back with it. */
const stands = (state: State, file: Id): boolean => Object.values(state.messages).some((message) => message.deletedAt === undefined && filesOfMessage(message).includes(file))
/** The newer version, when there is one: this one is not valid any more. One whose message was deleted is passed over, to what came after it. */
export function replacedBy(state: State, file: Id): FileItem | undefined {
  const next = Object.values(state.files).filter((each) => each.replaces === file).sort((one, other) => -byTime(one, other))
  return next.find(({ id }) => stands(state, id)) ?? next.map(({ id }) => replacedBy(state, id)).find((each) => each !== undefined)
}
/** Older versions, the newest first. */
export function olderThan(state: State, file: FileItem): FileItem[] {
  const before = file.replaces === undefined ? undefined : state.files[file.replaces]
  return before === undefined ? [] : [...(stands(state, before.id) ? [before] : []), ...olderThan(state, before)]
}
/** The version that counts now: the file itself, or what took its place in the end. */
export function validOf(state: State, file: FileItem): FileItem {
  const newer = replacedBy(state, file.id)
  return newer === undefined ? file : validOf(state, newer)
}
/** "D" of HM-204_floor-plan_rev-D.pdf. */
export const revisionOf = (file: Pick<FileItem, 'name'>): string | undefined => /_rev-([\p{L}\d]+)\.\w+$/u.exec(file.name)?.[1]

export const bytesOf = (file: FileItem): number => file.tenths * 1024 * 1024 / 10
/** Megabytes with one decimal, added in tenths. */
export const megabytesOf = (files: readonly FileItem[]): number => files.reduce((sum, { tenths }) => sum + tenths, 0) / 10

export interface FileFilters {
  text?: string | undefined
  from?: readonly Id[] | undefined
  /** Posted in one of these conversations. */
  in?: readonly Id[] | undefined
  since?: Moment | undefined
  until?: Moment | undefined
  except?: { from?: readonly Id[] | undefined; in?: readonly Id[] | undefined } | undefined
}
/** The files that fit, the newest first. A name is found by its words, by who sent it and by what it shows. */
export const findFiles = (state: State, { text = '', from, in: places, since, until, except }: FileFilters = {}): FileItem[] => filesOf(state).filter((file) => {
  const posted = postedIn(state, file.id).map((message) => message.in)
  return (text.trim() === '' || holds(text, file.name, personOf(state, file.from).name, file.shows))
    && allows([file.from], from, except?.from) && allows(posted, places, except?.in)
    && (since === undefined || file.at >= since) && (until === undefined || file.at <= until)
})

/** A file and the versions it replaced that are in the same list: nobody picks an old plan by mistake. */
export interface Versions { file: FileItem; older: FileItem[] }
export function byVersion(state: State, files: readonly FileItem[]): Versions[] {
  const here = new Set(files.map(({ id }) => id))
  const inside = new Set(files.flatMap((file) => olderThan(state, file).map(({ id }) => id)))
  return files.filter(({ id }) => !inside.has(id)).map((file) => ({ file, older: olderThan(state, file).filter(({ id }) => here.has(id)) }))
}
export const ofKind = (files: readonly FileItem[], kind: FileKind | 'all'): FileItem[] => (kind === 'all' ? [...files] : files.filter((file) => file.kind === kind))

/** Those from another house who read along. */
export function guestsIn(state: State, conversation: Id): Person[] {
  const at = state.conversations[conversation]
  return (at === undefined ? [] : isChannel(at) ? at.members : at.people).map((id) => personOf(state, id)).filter(({ guest }) => guest === true)
}
/** The private channel that alone holds a file so far: whoever shares it lets it out. */
export function heldBack(state: State, file: Id): Channel | undefined {
  const places = [...new Set(postedIn(state, file).map((message) => message.in))].map((id) => state.conversations[id])
  const [only] = places
  return places.length === 1 && isChannel(only) && only.private ? only : undefined
}
/** Whoever of these people would see a file for the first time, and the private channel it leaves. */
export function strangersTo(state: State, file: Id, people: readonly Id[]): { channel: Channel; people: Id[] } | undefined {
  const channel = heldBack(state, file)
  const strangers = channel === undefined ? [] : people.filter((id) => id !== state.me && !channel.members.includes(id))
  return channel === undefined || strangers.length === 0 ? undefined : { channel, people: strangers }
}
