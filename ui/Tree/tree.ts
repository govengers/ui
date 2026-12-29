// What a Tree shows: nodes that hold others, as the rows that stand under each other, and the way to one.
import type { RouteLocationRaw } from 'vue-router'
import type { IconName } from '../Icon/icons'

export interface TreeNode {
  id: string
  label: string
  icon?: IconName | undefined
  /** How many things are in it that are not nodes: papers, bookings. */
  count?: number | undefined
  /** What is in it. An empty list is a folder with nothing in it, without a list it is not a folder. */
  children?: readonly TreeNode[] | undefined
  /** There is something in it that is not here yet: `load` gets it when it is opened. */
  late?: boolean | undefined
  /** Why it stays as and where it is, as a sentence. */
  locked?: string | undefined
  /** Where it leads, when choosing it goes to a page: its name is a link then, for a new tab. */
  to?: RouteLocationRaw | undefined
  /** What stands in the columns, by their key. */
  cells?: Readonly<Record<string, string>> | undefined
}

export interface TreeColumn {
  key: string
  label: string
  /** Figures stand under each other at the end. */
  align?: 'start' | 'end' | undefined
}

export interface NodeRow<Node extends TreeNode = TreeNode> {
  kind: 'node'
  key: string
  node: Node
  /** From 1 on. */
  level: number
  /** The one it is in; null at the top. */
  parent: string | null
  /** From 1 on, among those beside it, and how many those are. */
  place: number
  of: number
  /** It can be opened. */
  opens: boolean
  open: boolean
}
/** wait: it is being read. failed: it could not be. empty: there is nothing in it. new: its name is being typed. */
export interface PlainRow { kind: 'wait' | 'failed' | 'empty' | 'new'; key: string; level: number; parent: string | null }
export type Row<Node extends TreeNode = TreeNode> = NodeRow<Node> | PlainRow

export interface RowsAsked {
  open: ReadonlySet<string>
  /** What became of reading a late one. */
  reading?: ReadonlyMap<string, 'wait' | 'failed'> | undefined
  /** Something new gets its name in this one; null: at the top. */
  adding?: string | null | undefined
}

export function rowsOf<Node extends TreeNode>(nodes: readonly Node[], { open, reading, adding }: RowsAsked): Row<Node>[] {
  const rows: Row<Node>[] = []
  function walk(list: readonly Node[], level: number, parent: string | null): void {
    if (adding !== undefined && adding === parent) rows.push({ kind: 'new', key: 'new', level, parent })
    list.forEach((node, index) => {
      const { id, late = false, children } = node
      const isOpen = open.has(id)
      const some = late || (children?.length ?? 0) > 0
      rows.push({ kind: 'node', key: id, node, level, parent, place: index + 1, of: list.length, opens: some || adding === id || (isOpen && children !== undefined), open: isOpen && (some || children !== undefined) })
      if (!isOpen) return
      const state = children === undefined || children.length === 0 ? reading?.get(id) : undefined
      if (state) rows.push({ kind: state, key: `${state}:${id}`, level: level + 1, parent: id })
      else if (children?.length === 0 && !late && adding !== id) rows.push({ kind: 'empty', key: `empty:${id}`, level: level + 1, parent: id })
      walk((children ?? []) as readonly Node[], level + 1, id)
    })
  }
  walk(nodes, 1, null)
  return rows
}

/** The ones it is in, from the top down, and itself; undefined when it is not there. */
export function wayTo<Node extends TreeNode>(nodes: readonly Node[], id: string): Node[] | undefined {
  for (const node of nodes) {
    if (node.id === id) return [node]
    const way = node.children && wayTo(node.children as readonly Node[], id)
    if (way) return [node, ...way]
  }
  return undefined
}

/** Where to go on when one is gone: the next beside it, the one before it, else the one it was in. */
export function heirOf(way: readonly TreeNode[], top: readonly TreeNode[], here: (id: string) => boolean): string | undefined {
  for (let level = way.length - 1; level >= 0; level -= 1) {
    const gone = way[level]!.id
    const beside = (level === 0 ? top : way[level - 1]!.children ?? []).map(({ id }) => id)
    const at = beside.indexOf(gone)
    const heir = [...beside.slice(at + 1), ...beside.slice(0, at).reverse(), ...(level > 0 ? [way[level - 1]!.id] : [])].find((id) => id !== gone && here(id))
    if (heir !== undefined) return heir
  }
  return undefined
}
