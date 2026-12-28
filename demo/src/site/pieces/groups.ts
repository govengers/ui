// The groups of the cards in the words of somebody who needs something, and their place on /components.
import type { Group } from '../../../../scripts/cards'

const titles: Record<Group, string> = {
  Frame: 'Frame and navigation', Actions: 'Buttons and actions', Input: 'Fields and forms', Lists: 'Lists and tables', Figures: 'Figures and charts',
  Overlays: 'Dialogs and panels', Messages: 'Messages and states', Surfaces: 'Surfaces and marks', Records: 'Records and approvals', Conversation: 'Conversation',
  Files: 'Files', Agents: 'Agents', Accounts: 'Sign-in and accounts', Modules: 'Shared modules', Pages: 'Whole pages', Patterns: 'Guides',
}
export const groupTitle = (group: Group): string => titles[group]
export const anchorOf = (group: Group): string => group.toLowerCase()
