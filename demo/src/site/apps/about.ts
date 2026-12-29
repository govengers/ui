// What the site says about each sample application before anybody opens it: the kind of work, one
// sentence with a figure that stands on its first screen, the first thing to press, and the pieces
// worth naming first. What an application really uses is read from its code.
import { madeWith } from 'virtual:catalog'

export interface About {
  /** What people call this kind of application. */
  kind: string
  /** The job on the first screen, with a figure that can be read there. */
  scene: string
  /** One thing to do there, and what happens. */
  attempt: string
  /** Named first, as far as the application uses them; six are shown. */
  pieces: readonly string[]
}

export const about: Readonly<Record<string, About>> = {
  accounting: {
    kind: 'Accounting',
    scene: 'Ten bank lines have no place in the books yet. When they have one, ledger and bank agree at 17,714.30 EUR.',
    attempt: 'Confirm the line of Kulturhaus Kranspeicher: the missing 47.60 is the discount that was agreed.',
    pieces: ['Combobox', 'DetailDrawer', 'CommandPalette', 'RadioGroup', 'ActionBar', 'AppShell', 'Tabs'],
  },
  erp: {
    kind: 'ERP',
    scene: 'Five customer orders worth €46,351.70 would ship late, four of them because one supplier moved a delivery.',
    attempt: 'Pick the cheapest fix for the lifting column: €186.00 bring four late orders back on time.',
    pieces: ['Table', 'Chart', 'Board', 'DetailDrawer', 'FacetFilter', 'ActionBar', 'SearchTable', 'AppShell'],
  },
  documents: {
    kind: 'Documents',
    scene: 'Nine documents wait on the desk. The first is an invoice, €288.00 above the offer it was ordered on.',
    attempt: 'Send the first invoice back: it charges 22 hours of labour, and 19 were offered.',
    pieces: ['FileUpload', 'ApprovalRoute', 'DecisionCard', 'FacetFilter', 'Combobox', 'DateField', 'ActionBar', 'Sheet', 'CommandPalette', 'AppShell'],
  },
  projects: {
    kind: 'Projects',
    scene: 'Three working days before the cycle ends, four things wait for the firmware lead.',
    attempt: 'Approve what Leyla asks for: the next question takes its place, and Undo is in reach.',
    pieces: ['Board', 'Lanes', 'LoadGrid', 'ItemList', 'Activity', 'DateField', 'Combobox', 'NotificationInbox', 'CommandPalette', 'AgentDock', 'AppShell'],
  },
  chat: {
    kind: 'Team chat',
    scene: 'A glass panel arrived cracked, and a purchase of 1,840.00 EUR needs a yes by 10:00.',
    attempt: 'Approve the new pane for showcase 7: the answer stands in the thread, with your name and the time.',
    pieces: ['MessageList', 'Composer', 'DecisionCard', 'ReactionBar', 'AvatarGroup', 'HoverCard', 'CommandPalette', 'AppShell'],
  },
  agents: {
    kind: 'Agents',
    scene: 'Agents did the work, six decisions are left to a person. The first: 14 refunds, €763.90 in all, before 10:00.',
    attempt: 'Leave out Erik Sand, who travelled after all: 14 refunds become 13, and €702.60 go out.',
    pieces: ['AgentDock', 'JobProgress', 'Activity', 'BarList', 'RadioGroup', 'CommandPalette', 'AppShell', 'Checkbox', 'Dialog'],
  },
  starter: {
    kind: 'Recipes',
    scene: 'Customers and orders of a coffee roaster: the page recipes of this collection put together, for a project to begin with.',
    attempt: 'Open Customers and filter by a country, then open one and change its address.',
    pieces: ['ListPage', 'DetailPage', 'SettingsPage', 'LoginPage', 'Changelog', 'SearchTable'],
  },
}

export const aboutOf = (id: string): About => about[id] ?? about['starter']!

/** In every application, and no reason to look at one. */
const everyday = new Set(['Banner', 'Button', 'EmptyState', 'Field', 'Icon', 'Input', 'Page', 'PageHeader', 'Skeleton'])

/** Six pieces that carry the application, and what else it uses, by name. */
export function carriedBy(id: string): { names: string[]; rest: string[] } {
  const used = madeWith[id] ?? []
  const names = [...new Set([...aboutOf(id).pieces.filter((name) => used.includes(name)), ...used.filter((name) => !everyday.has(name)), ...used])].slice(0, 6)
  return { names, rest: used.filter((name) => !names.includes(name)).sort((a, b) => a.localeCompare(b)) }
}
