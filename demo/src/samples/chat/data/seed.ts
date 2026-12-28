// All rows of a fresh start, by table and id. An empty workspace keeps the people, the rooms and the
// rules: somebody has set it up, nobody has written yet.
import type { Id, State, Tables } from '../types'
import { channels, directs, seats } from './channels'
import { talks } from './directs'
import { answered, answers, earlier } from './earlier'
import { files } from './files'
import { harbour, pane, paneThread } from './harbour'
import { items } from './items'
import { partnerChannels, partnerMessages, partnerSeats } from './partners'
import { lastVisit, me, people, projects, rules, searches, workspaces } from './people'
import { rooms, roomThreads } from './rooms'

const byId = <Row extends { id: Id }>(rows: readonly Row[]): Record<Id, Row> => Object.fromEntries(rows.map((row) => [row.id, row]))

export function seed(empty = false): State {
  const tables: Tables = {
    workspaces: byId(workspaces),
    people: byId(people),
    conversations: byId([...channels, ...directs, ...partnerChannels]),
    seats: byId([...seats, ...partnerSeats]),
    messages: byId([...earlier, ...answers, ...harbour, ...pane, ...rooms, ...talks, ...partnerMessages]),
    threads: byId([paneThread, ...answered, ...roomThreads]),
    files: byId(files),
    items: byId(items),
    rules: byId([rules]),
    projects: byId(projects),
    // Nothing is read since yesterday evening: without a row here, `lastVisit` counts.
    reads: {}, drafts: {}, scheduled: {}, huddles: {}, notes: {},
  }
  if (empty) Object.assign(tables, { messages: {}, threads: {}, files: {}, items: {}, conversations: byId([...channels, ...partnerChannels]) })
  // A copy: the rows are changed by replacing them, and a test may still hold on to the files' own.
  return { ...structuredClone(tables), me, workspace: workspaces[0]!.id, lastVisit, searches: empty ? [] : searches, typing: {} }
}
