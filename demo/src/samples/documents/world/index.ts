// The archive as a server: tables from seed/, rules from rules/, reads and calls beside this file.
// A view asks useLive(live.<read>) and sends calls.<name> through useCommand() (../useCommand.ts).
import { worldOf } from '../../../fake/world'
import { documentStates, documentTypes, type Tables } from '../model/types'
import { me } from '../model/people'
import { seed } from '../seed'
import { answer, approvalCalls } from './calls/approvals'
import { documentCalls, documentUploads } from './calls/document'
import { libraryCalls } from './calls/library'
import { postCalls, postUploads } from './calls/post'
import { retentionCalls } from './calls/retention'
import { inboxCalls, searchCalls, sharingCalls } from './calls/sharing'
import { showNotification, tell } from './news'
import { reads } from './reads'
import { nameOf } from './refuse'
import { showDocument, showRoute, showShare, type Shown } from './shown'

/** Marta answers by herself, once, while the visitor looks round; ?still=1 and an undo hold it back. */
const martaAnswers = 150_000
/** And the electrician looks at his plan. */
const lohrmannOpens = 80_000

export const archive = worldOf<Tables, Shown>().define({
  name: 'documents',
  user: { table: 'people', id: me },
  // An empty archive has its people, its filing plan and the companies it knows.
  keep: ['people', 'partners', 'folders'],
  seed,
  tables: {
    documents: {
      fields: {
        title: { type: 'string', search: true }, from: { type: 'string', search: true }, number: { type: 'string', search: true }, type: { type: 'enum', enum: documentTypes }, state: { type: 'enum', enum: documentStates }, folder: 'string', path: 'string', within: 'stringArray', shut: 'bool', partner: 'string', date: 'time', amount: 'int', gross: 'float', endsOn: 'time', nextInspection: 'time',
        tags: 'stringArray', owner: 'string', arrivedAt: 'time', keepUntil: 'time', trashedAt: 'time', due: 'bool',
      },
      sort: ['-date'], facets: ['type', 'state', 'from', 'tags'], show: showDocument,
    },
    routes: { fields: { title: { type: 'string', search: true }, from: { type: 'string', search: true }, holders: { type: 'string', search: true }, document: { type: 'string', search: true }, state: { type: 'enum', enum: ['open', 'sentBack', 'done', 'withdrawn'] }, type: { type: 'enum', enum: documentTypes }, askedBy: 'string', holder: 'string', pile: 'string', ownPile: 'string', since: 'time', due: 'time', finishedAt: 'time', mine: 'bool', overdue: 'bool' }, sort: ['since'], show: showRoute, maximum: 500 },
    shares: { fields: { title: { type: 'string', search: true }, forWhom: { type: 'string', search: true }, active: 'bool', ends: 'time', endedOn: 'time', lastOpened: 'time' }, sort: ['ends'], show: showShare },
    notifications: { fields: { title: { type: 'string', search: true }, createdAt: 'time', readAt: 'time' }, sort: ['-createdAt'], show: showNotification },
    people: { fields: { name: { type: 'string', search: true }, role: 'string' }, sort: ['name'] },
    partners: { fields: { name: { type: 'string', search: true }, short: { type: 'string', search: true } }, sort: ['name'] },
  },
  reads,
  calls: { ...approvalCalls, ...postCalls, ...libraryCalls, ...documentCalls, ...retentionCalls, ...sharingCalls, ...searchCalls, ...inboxCalls },
  uploads: { ...postUploads, ...documentUploads },
  start(context) {
    // Somebody outside opens a link for the first time, while one looks on or not.
    context.after(lohrmannOpens, () => {
      const plan = context.rows('shares').find(({ id }) => id === 'lighting-hall-2')
      if (plan?.active !== true || plan.opened > 0) return
      context.update('shares', plan.id, { visits: [{ at: context.now() }] })
      tell(context, { by: { name: plan.forWhom, kind: 'company' }, what: 'opened', about: { title: plan.title }, route: `/sharing?item=${plan.id}` })
    })
    const renewal = context.tables.routes.find(({ document }) => context.tables.documents.find(({ id }) => id === document)?.title === 'Insurance renewal 2027')
    if (renewal === undefined) return
    context.after(martaAnswers, () => {
      if (context.tables.routes.find(({ id }) => id === renewal.id)?.state !== 'open') return
      answer(context, renewal.document, 'marta', { answer: 'approved' })
      tell(context, { by: { name: nameOf('marta'), kind: 'person' }, what: 'approved', about: { title: context.get('documents', renewal.document).title }, route: `/approvals?tab=finished&item=${renewal.id}` })
    })
  },
})
export const { live, calls, uploads } = archive
export type { ApprovalsData, Changes, DeskData, DeskItem, DestructionData, DocumentData, DoorData, FolderRow, RetentionData, RetentionGroup, SearchHit, SearchResult, Instead, ShownNote, ShownVersion } from './reads'
export type { HistoryEntry } from './history'
export type { SharedContent, SharedItem, Shown, ShownDocument, ShownRoute, ShownShare, ShownStep } from './shown'
