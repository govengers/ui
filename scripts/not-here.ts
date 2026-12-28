// What people look for and do not find (D10): words of other libraries for which this collection
// has no piece, with what to take instead. Shown at the end of INDEX.md, so an agent does not
// invent the component. An entry leaves the page by itself once a card has one of its words as
// name or intent; `just index` then says that it can be deleted here.

import type { Card } from './cards'

export interface Missing {
  /** The words people say, the most common first. */
  words: string[]
  /** What to take instead, pieces in backticks. */
  use: string
}

export const notHere: readonly Missing[] = [
  { words: ['breadcrumb'], use: 'one level up is the `back` of `PageHeader`' },
  { words: ['accordion', 'collapsible', 'disclosure'], use: 'the native `<details>` and `<summary>`' },
  { words: ['segmented control', 'button group', 'toggle group'], use: '`Tabs` for views, `RadioGroup` for a value' },
  { words: ['split button'], use: 'a `Button` beside a `Menu`' },
  { words: ['date picker', 'calendar'], use: '`Input` with `type="date"`, for a period `RangePicker`' },
  { words: ['slider', 'range slider'], use: '`Input` with `type="number"`' },
  { words: ['tags input', 'multi combobox', 'token field'], use: 'Checkboxes in a `Field` with `group`, above a list `FacetFilter`' },
  { words: ['color picker', 'colour picker'], use: 'the native `<input type="color">`' },
  { words: ['rating', 'stars'], use: '`RadioGroup`' },
  { words: ['wysiwyg editor'], use: '`Markdown`, with toolbar and preview' },
  { words: ['tree', 'tree view', 'folder tree'], use: 'one `ListPage` per level, the parent as its filter' },
  { words: ['infinite scroll', 'virtual list'], use: '`Pagination`, with `cursor` for long lists' },
  { words: ['carousel', 'slideshow'], use: '`Card`s in a grid with `Pagination`, nothing hidden' },
  { words: ['gantt', 'calendar view', 'schedule'], use: 'a `Table` with start and end' },
  { words: ['split view', 'resizable panels'], use: 'a list with its `DetailDrawer`' },
  { words: ['hover card'], use: '`Popover`, opened by a press' },
  { words: ['divider', 'separator'], use: 'space first, else a border in `--ui-border`' },
  { words: ['stack', 'flex', 'layout grid'], use: 'CSS with `gap: var(--ui-space-4)`; there are no layout components' },
  { words: ['map', 'video player', 'code editor', 'spreadsheet'], use: 'a library of its own, dressed in the `--ui-*` tokens' },
  { words: ['hero', 'pricing table', 'testimonials'], use: 'none, the collection has no marketing pages' },
]

/** The entries no card answers yet. */
export function stillMissing(cards: readonly Card[], entries = notHere): Missing[] {
  const said = new Set(cards.flatMap(card => [card.name.replace(/([a-z])([A-Z])/g, '$1 $2'), card.name, ...card.intent]).map(word => word.toLowerCase()))
  return entries.filter(({ words }) => !words.some(word => said.has(word)))
}
