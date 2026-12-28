---
name: ColumnsPicker
tier: block
group: Lists
line: Choice of the visible table columns, remembered in the browser
intent: [column chooser, hide columns, columns, column picker, show columns, visible columns, table columns, customize table]
uses: [Popover, Button, Icon, Checkbox]
livewire: false
status: ready
laws: [choice-overload, cognitive-bias, millers-law, parkinsons-law, working-memory]
---

# ColumnsPicker

Which columns a table shows: a ghost icon button opens a list of checkboxes, one per column, and a
Reset item. Required columns stay ticked and disabled. With `storageKey` the choice survives a
reload in localStorage.

## When to use it

- A table with more columns than most people need every day.

## Use something else when

- Fewer rows instead of fewer columns: [FacetFilter](../FacetFilter/FacetFilter.md).
- A column that only phones leave out: `hideOnPhone` on the columns of
  [Table](../../Table/Table.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `ColumnsPicker.vue`, `columns.ts` | to use it: skim; to change it: read | the behaviour |
| the cards of `Popover`, `Button`, `Icon`, `Checkbox` | when their props show up here | what the composed pieces do |
| `ui/tokens.css` | only when changing the look | the tokens it reads |
| `@/api/runtime`, `@/api/vue` types named under "With livewire" | when wiring it | the descriptor props |

Do not load:

| Skip | Why |
|------|-----|
| `ColumnsPicker.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |


## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `columns` | `ColumnOption[]` | required | `{ key, label, required? }`; a `TableColumn` with `required` fits |
| `modelValue` | `string[]` | required | v-model: the visible keys, always in column order with the required ones |
| `storageKey` | `string` | none | remembers the choice under this localStorage key; Reset forgets it |

## Slots

None.

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:modelValue` | `string[]` | a box ticked, Reset, or a stored choice restored on mount |

## Exposes

`open()`: opens the list (a demo, a keyboard shortcut).

## Usage

```ts
const visible = ref(['name', 'status', 'revenue'])
const shown = computed(() => columns.filter(column => visible.value.includes(column.key)))
```

```vue
<ColumnsPicker v-model="visible" :columns="columns" storage-key="customers.columns" />
<Table :columns="shown" :rows="items" row-key="id" />
```

## Agent

The trigger's name is "Columns"; every checkbox row carries `data-column="<key>"` and the
column's label as its name. The choice is plain data: an agent sets the v-model.

## Gotchas

- Reset returns to the v-model the page started with, not to the stored choice.
- A stored choice is normalized on read: columns that no longer exist drop out, required ones
  come back, so renaming a column never breaks a saved layout.
- Keyboard: arrows, Home and End move, Space ticks, Escape closes, Tab closes and moves on.
- A full or blocked localStorage keeps the choice until reload, silently.
