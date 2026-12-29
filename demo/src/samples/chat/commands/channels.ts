// Rooms: join, open, change, leave, and your own order of them.
import { change, state, type Inverse, type Writer } from '../state'
import { sections } from '../data/channels'
import { channelNamed, directWith, isChannel } from '../derive/places'
import { answered, mayChange, Refused } from '../server'
import type { Channel, Id, Seat } from '../types'
import { now } from './triage'

const channelOf = (id: Id): Channel => {
  const channel = state.conversations[id]
  if (!isChannel(channel)) throw new Refused('gone')
  return channel
}
const seated = (workspace = state.workspace): Seat[] => Object.values(state.seats).filter(({ id }) => state.conversations[id]?.workspace === workspace).sort((one, other) => one.rank - other.rank)
const nextRank = (workspace?: Id): number => (seated(workspace).at(-1)?.rank ?? 0) + 1

/** An id one can read in the address; with a number where somebody or something has that one already: a channel may be called like a person, or like the message a thread hangs on. */
function idFor(name: string): Id {
  const plain = name.replaceAll('ß', 'ss').normalize('NFD').replace(/[^a-z0-9-]/g, '').replace(/^-+|-+$/g, '') || 'channel'
  let id = plain
  for (let n = 2; state.conversations[id] !== undefined || state.messages[id] !== undefined; n++) id = `${plain}-${n}`
  return id
}

/** Lower case, words joined by hyphens: how the name of a channel stands. Every letter stays as it is written, or nobody would find #hafenstraße again. */
export const channelName = (typed: string): string => typed.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu, '-').replace(/^-/, '').slice(0, 60)

function sit(rows: Writer, channel: Channel, section: string): void {
  rows.put('seats', { id: channel.id, section, rank: nextRank(channel.workspace), followed: false })
  if (!channel.members.includes(state.me)) rows.patch('conversations', channel.id, { members: [...channel.members, state.me] })
  // What was written before is not new to somebody who comes in.
  rows.put('reads', { id: channel.id, until: now() })
}

export function joinChannel({ id }: { id: Id }): Inverse {
  mayChange()
  const channel = channelOf(id)
  if (channel.archivedAt !== undefined) throw new Refused('archived')
  if (channel.private) throw new Refused('invitation')
  return state.seats[id] === undefined ? change((rows) => sit(rows, channel, sections.rest)) : () => undefined
}

export interface NewChannel { name: string; purpose?: string; private?: boolean; members?: readonly Id[]; /** The one on the screen when it was asked for: Redo makes it there again. */ workspace?: Id }
/** A name that is taken is refused with who is there, so that the form can offer to open it. */
export async function createChannel({ name, purpose = '', private: closed = false, members = [], workspace = state.workspace }: NewChannel): Promise<Inverse & { id: Id }> {
  const given = channelName(name).replace(/-$/, '')
  if (given === '') throw new Refused('nameless')
  const there = channelNamed(state, given, workspace)
  if (there !== undefined) throw new Refused('taken', { name: there.name, people: there.members.length + there.others })
  await answered()
  const id = idFor(given)
  const back = change((rows) => {
    const channel: Channel = { kind: 'channel', id, name: given, workspace, purpose: purpose.trim(), private: closed, createdBy: state.me, createdAt: now(), members: [...new Set([state.me, ...members])], others: 0 }
    rows.put('conversations', channel)
    sit(rows, channel, sections.rest)
  })
  return Object.assign(back, { id })
}

export function leaveChannel({ id }: { id: Id }): Inverse {
  mayChange()
  const channel = channelOf(id)
  return change((rows) => {
    rows.drop('seats', id)
    rows.patch('conversations', id, { members: channel.members.filter((member) => member !== state.me) })
  })
}

/** Readable, and nobody writes there any more. Whoever made it decides so. */
export function archiveChannel({ id, archived = true }: { id: Id; archived?: boolean }): Inverse {
  mayChange()
  if (channelOf(id).createdBy !== state.me) throw new Refused('notYours')
  return change((rows) => rows.patch('conversations', id, { archivedAt: archived ? now() : undefined }))
}

export function updateChannel({ id, purpose }: { id: Id; purpose: string }): Inverse {
  mayChange()
  channelOf(id)
  return change((rows) => rows.patch('conversations', id, { purpose: purpose.trim() }))
}

export function addMembers({ id, members }: { id: Id; members: readonly Id[] }): Inverse {
  mayChange()
  const channel = channelOf(id)
  return change((rows) => rows.patch('conversations', id, { members: [...new Set([...channel.members, ...members])] }))
}

/** Keeps a message beside the channel for everybody, or lets it go. */
export function pinMessage({ id, pinned = true }: { id: Id; pinned?: boolean }): Inverse {
  mayChange()
  if (state.messages[id] === undefined || state.messages[id].deletedAt !== undefined) throw new Refused('gone')
  return change((rows) => rows.patch('messages', id, { pinned: pinned ? { by: state.me, at: now() } : undefined }))
}

/** What is new there stands under Following in Catch up, or not. */
export function followChannel({ id, follow }: { id: Id; follow: boolean }): Inverse {
  mayChange()
  return change((rows) => rows.patch('seats', id, { followed: follow }))
}

/** Your own order: under another heading, or in front of another channel; `before: null` is the end. */
export function moveChannel({ id, section, before = null }: { id: Id; section?: string; before?: Id | null }): Inverse {
  mayChange()
  const seat = state.seats[id]
  if (seat === undefined) throw new Refused('gone')
  const rest = seated().filter((each) => each.id !== id)
  const at = before === null ? rest.length : Math.max(0, rest.findIndex((each) => each.id === before))
  const order = [...rest.slice(0, at), seat, ...rest.slice(at)]
  return change((rows) => {
    if (section !== undefined) rows.patch('seats', id, { section })
    order.forEach((each, index) => { if (each.rank !== index + 1) rows.patch('seats', each.id, { rank: index + 1 }) })
  })
}

/** The conversation with these people, new when there was none. */
export function openDirect({ people }: { people: readonly Id[] }): Inverse & { id: Id } {
  const others = people.filter((id) => id !== state.me)
  if (others.length === 0) throw new Refused('nobody')
  const there = directWith(state, others)
  if (there !== undefined) return Object.assign(() => undefined, { id: there.id })
  mayChange()
  // The same name in the second workspace is another conversation.
  const id = idFor([...(state.workspace === 'norrholt' ? [] : [state.workspace]), ...others].join('-'))
  return Object.assign(change((rows) => rows.put('conversations', { kind: 'direct', id, workspace: state.workspace, people: others })), { id })
}
