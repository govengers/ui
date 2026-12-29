// Whoever makes a link tries it: pasted into another tab it has to open. That tab begins with an archive
// of its own, as on the first moment, so it asks the tabs of this browser what they know of the link, and
// tells them that it was opened. With a real server there is nothing of this.
import { onScopeDispose, ref, watch, type Ref } from 'vue'
import { useLiveList } from '@/api/vue'
import { useSample } from '../../sample'
import type { DocumentRow, Share, Tables, Version } from '../model/types'
import { live, type Shown } from '../world'
import { visit } from '../world/calls/sharing'
import { tell } from '../world/news'

type Told = { ask: string } | { share: Share; documents: DocumentRow[]; versions: Version[] } | { opened: string } | { gone: string }
/** Longer than another tab of this browser needs. */
const patience = 300

function open(hear: (told: Told) => void): (told: Told) => void {
  if (typeof BroadcastChannel === 'undefined') return () => undefined
  const channel = new BroadcastChannel('aktenried')
  channel.onmessage = ({ data }: MessageEvent<Told>) => hear(data)
  onScopeDispose(() => channel.close())
  // What it knows is plain data; a proxy of Vue cannot be sent.
  return (told) => channel.postMessage(JSON.parse(JSON.stringify(told)))
}

/** The application answers for its links, and hears when one is opened. */
export function answerOtherTabs(): void {
  const { context } = useSample<Tables, Shown>().engine
  const { tables } = context
  /** The links that lie open in another tab. */
  const elsewhere = new Set<string>()
  function answer(asked: string): void {
    const share = tables.shares.find(({ token }) => token === asked)
    // Made and taken back with Undo: where it lies open nobody else would say so.
    if (share === undefined) return elsewhere.has(asked) ? say({ gone: asked }) : undefined
    elsewhere.add(asked)
    const shared = (id: string): boolean => share.documents.some((each) => each.id === id)
    say({ share, documents: tables.documents.filter(({ id }) => shared(id)), versions: tables.versions.filter(({ document }) => shared(document)) })
  }
  const say = open((told) => {
    if ('ask' in told) answer(told.ask)
    else if ('opened' in told) {
      const share = tables.shares.find(({ token }) => token === told.opened)
      if (share === undefined) return
      visit(context, share.id)
      tell(context, { by: { name: share.forWhom, kind: 'company' }, what: 'opened', about: { title: share.title }, route: `/sharing?item=${share.id}` })
    }
  })
  // One that ends, or lasts longer, does so where it lies open, too.
  watch(useLiveList(live.shares, { limit: 100 }).items, () => { for (const token of elsewhere) answer(token) })
}

/** The page of somebody outside: `asked` is true once the other tabs had their time to answer. */
export function askOtherTabs(token: string): { asked: Ref<boolean>; opened: () => void } {
  const { context } = useSample<Tables, Shown>().engine
  const asked = ref(typeof BroadcastChannel === 'undefined')
  function put<Table extends 'shares' | 'documents' | 'versions'>(table: Table, rows: Tables[Table]): void {
    for (const row of rows) context.update(table, row.id, row as never) ?? context.insert(table, row as never)
  }
  const say = open((told) => {
    if ('gone' in told && told.gone === token) for (const { id } of context.tables.shares.filter((share) => share.token === token)) context.remove('shares', id)
    if (!('share' in told) || told.share.token !== token) return
    put('documents', told.documents)
    put('versions', told.versions)
    put('shares', [told.share])
    asked.value = true
  })
  if (!asked.value) {
    say({ ask: token })
    const timer = setTimeout(() => { asked.value = true }, patience)
    onScopeDispose(() => clearTimeout(timer))
  }
  return { asked, opened: () => say({ opened: token }) }
}
