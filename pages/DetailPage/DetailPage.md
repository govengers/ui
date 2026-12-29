---
name: DetailPage
tier: page
group: Pages
line: One record: what counts first, what belongs to it, one next step
intent: [record page, customer page, inline edit, detail page, entity page, view and edit, related records, not found page, activity and notes, next and previous record, status with a reason, repeat an order]
uses: [Page, PageHeader, ActionBar, Avatar, Badge, Banner, Button, Card, Combobox, DescriptionList, Dialog, EmptyState, Field, Figure, Icon, Input, NumberField, OptionList, Select, Sheet, Skeleton, Sparkline, Table, Textarea, Toast, TokenField, agent, format, shortcuts, steady, submit, undo, way, Activity, DetailForm, LiveForm, RecordNav]
livewire: true
status: ready
laws: [chunking, pareto-principle, selective-attention, doherty-threshold]
---

# DetailPage

One record (D33), written for a customer one is about to call: the name, the status (a Badge when it is not as usual), what they owe and
what they are worth, whom to call, their orders, and what colleagues wrote down. One Button goes on from here, by the
status: "New order", "Take off hold", "Reactivate". What is rarer or cannot be taken back is in the menu.

## When to use it

- Everything about a customer, an order or a contract at its own address: to read first, to change now and then.

## Use something else when

- A quick look from the list: [DetailDrawer](../../ui/blocks/DetailDrawer/DetailDrawer.md).
- It is filled in from top to bottom every time: [DetailForm](../../ui/blocks/DetailForm/DetailForm.md).
- Settings of the workspace or the person: [SettingsPage](../SettingsPage/SettingsPage.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `DetailPage.vue`, `messages.ts`, `actions.ts` | to use it: skim; to change it: read | the order of the parts, the next step, the menu |
| the file of one part (below) | when that part changes | each reads for itself and stands alone |
| the cards of `PageHeader`, `RecordNav`, `LiveForm`, `Activity`, `undo`, `way` | when their props show up here | what the composed pieces do |
| the cards of `Page`, `ActionBar`, `Avatar`, `Badge`, `Banner`, `Button`, `Card`, `Combobox`, `DescriptionList`, `Dialog`, `EmptyState`, `Field`, `Figure`, `Icon`, `Input`, `NumberField`, `OptionList`, `Select`, `Sheet`, `Skeleton`, `Sparkline`, `Table`, `Textarea`, `Toast`, `TokenField`, `agent`, `format`, `shortcuts`, `steady`, `submit`, `DetailForm` | only when something about them is unclear | the same |
| `ui/tokens.md` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `DetailPage.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Files

| File | What | What it asks the server |
|------|------|--------------------------|
| `DetailPage.vue` | the head, the next step, the menu, the parts in their order | `customers.item`, `users`, `ordersSum`, `updateCustomer`, `deleteCustomer`, `undo` |
| `CustomerFigures.vue` | the two figures; what is owed leads to the order it is about, or to all that wait; the revenue has its course beside it | `customerFigures` |
| `CustomerOrders.vue` | the five newest orders, what the earlier ones come to, and the sum of all, which leads to them; drafts and what was cancelled are counted beside it and not in it | `orders`, `ordersSum` |
| `CustomerDetails.vue`, `CustomerForm.vue`, `CustomerPicture.vue` | who they are, to read and to copy; the form in the same place, once the record is read; with `pictures` the photograph of the place is one of its fields | `updateCustomer`, `uploadFile` |
| `CustomerHistory.vue` | what colleagues wrote down and changed, and the field for the next note, which keeps what was begun | `customerHistory`, `addCustomerNote`, `undo` |
| `NewOrder.vue` | the price list with a number at each article, what the last order had (cancelled ones apart) first and filled in; without its `customer`, from a list of orders, it asks for one | `customers`, `articles`, `orders`, `orders.item`, `createOrder` |
| `StatusDialog.vue` | why somebody goes on hold or is given up | |
| `actions.ts` | `updateCustomer`, `addCustomerNote`, `deleteCustomer` as `AgentAction`s (D48) | |
| `messages.ts` | every string under `customers.detail` (en, de) | |

## When copying

`node copy.mjs DetailPage --as invoice,invoices` writes it to `src/pages/Invoices/` with `customer` renamed everywhere. Beside a list page its
texts and actions are called `DetailPage.messages.ts` and `DetailPage.actions.ts`.

**A record with positions that is written**, a repair or an invoice, needs the smaller part of it: `DetailPage.vue`, `own.ts`, `CustomerDetails.vue` with its
form, and `CustomerHistory.vue` where the server has one. `CustomerFigures.vue`, `CustomerOrders.vue`, `NewOrder.vue` and `StatusDialog.vue` go. Its positions with prices
are [LineItems](../../ui/blocks/LineItems/LineItems.md) in a [DetailForm](../../ui/blocks/DetailForm/DetailForm.md), its way a
[WorkflowStatus](../../ui/blocks/WorkflowStatus/WorkflowStatus.md) in place of the next step in the head.

What is left is a customer's:

1. The two figures: what somebody wants to know before they do anything. More than two are a dashboard, and so are an axis and a table
   of the months: the bars only say whether they still order. No read for them on your
   server: take the part out before you invent numbers, or lead with two values of the record itself.
2. The next step: one per status, the act most of those who open the page came for. Without a status it is always the same one.
3. The related list: its read, its filter (`customerId eq id`), the columns, and the link with the same filter. The list behind it has to
   have a filter of that name, else the link breaks its promise.
4. The details: `facts` to read, `pick` and the Fields of the form. Every field the call checks gets a Field.
5. The history: the kinds your server tells, each with its sentence. Without one, the part goes.
6. `NewOrder` goes, or becomes the thing that is made from here.
7. The route with `props: true`: `{ path: '/invoices/:id', name: 'invoices.detail', component: () => import('./pages/Invoices/DetailPage.vue'), props:
   true, meta: { page: 'invoices.detail', title: 'Invoice', intent: 'Read one invoice, change it, take the next step' } }`. The names `invoices.list`, `orders.list` and `orders.detail` are linked to, and
   `provideUndo()` stands in `App.vue`.

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `id` | `string` | required | the record; the route passes it (`props: true`) |
| `pictures` | `boolean` | `false` | a picture of the place (`customer.picture`) over the details: for a product whose people know their customers by sight, together with [Directory](../Directory/Directory.md) as its list |

## What it does

- **To the next one.** Opened from the list, the head says "3 of 90" and leads on ([RecordNav](../../ui/blocks/RecordNav/RecordNav.md)); the way back is the list
  as it was left. The customer before stays until the next has arrived, so nothing flashes when <kbd>J</kbd> is pressed several times; what can be done does nothing meanwhile, and goes pale only
  when that takes longer than 400 ms (`usePassing`). When the next one is
  refused, nothing of the one before is left on the page; the parts wait for the name they stand under, whichever read comes first (`own.ts`). A form that
  is open closes, what is unsaved is asked about first; a note that was begun waits at its customer. What is
  done meanwhile is done to whoever still stands there.
- **Taken back, not asked.** Hold, reactivate and notes happen at once and have an Undo in their toast. On hold and churned ask for one
  thing, the reason: it stands over the page and in the history, beside the note, which stays. Reactivating takes the reason away, and so does marking somebody as churned who was on hold: the question says so.
- **Delete** is final: the question names the customer and how many orders go with them, or "all" where the count is not known, also while the count is still that of the one before.
- **Edit in place.** The facts stay until the form has read what it changes, then it stands in their place. Whoever ends it is back at Edit, with the card in sight and what they changed tinted.
  In it <kbd>Ctrl</kbd> or <kbd>Cmd</kbd> <kbd>S</kbd> saves, only what was changed is sent, and Cancel asks once something was typed. When a colleague
  changes the same field meanwhile, it says who and to what, and asks ([LiveForm](../../ui/blocks/LiveForm/LiveForm.md)). `?edit=1` opens it, from
  the menu of the list for example, and leaves the address at once.
- **The next order is mostly the last one**: the Sheet opens with its articles and numbers, and these stand before the rest of the price
  list. When another customer is picked after it, what was typed stays and a line says so, with a Button that takes out what was typed for the one before; all else is what that one had.
  Whoever leaves the page while it is sent is told by a toast how it ended.

## Layout

The parts are Cards, so the look decides whether they are boxes or sections under a rule. From 64rem on the details stand
beside the rest. Where a look carries the titles of Cards in a margin (`--ui-card-title: beside`) all parts stand under each other
and their titles in one line. On a phone the order is the same: figures, details, orders, activity, so that the number to call
is on the first screen. A picture belongs to the details: under them on a phone, beside them up to 64rem, over them from there.

## States

| State | Shows |
|-------|-------|
| loading | the head and every part in their shape, with their names. The buttons are those of an active customer, disabled: on a phone they are a row of their own, which would push the rest down |
| no order yet | no figures: "No orders yet" leads |
| `not_found`, also when somebody deletes it while it is open | "This customer does not exist" and the way back |
| `forbidden` | that it is not for this person, and the way back |
| the record failed | why, with Retry; nothing else |
| one part failed | that part says so, with its own Retry; the others stay. Where only the sum of the orders is missing, the link to all of them is there |
| `NewOrder`: the price list failed | why, with Retry; no sum and nothing to send |
| `NewOrder`: the last order failed, or reading it again did | says so, with Retry; the list can be used |
| `pictures`, and there is none or it does not come | the details alone, no hole; the form has the Button to add one |

## Keys

<kbd>E</kbd> edits. <kbd>J</kbd> and <kbd>K</kbd> are those of RecordNav.

## Agent

`data-page="customers.detail"`. "New order" is `createOrder`; hold, churned and reactivate are `updateCustomer`, like the submit of
the form; the note is `addCustomerNote`; Delete in the menu and in its question `deleteCustomer`. Fields are named after those of
the api, in the Sheet after the article. The page binds the actions of `actions.ts` with `useAgentAction`.

## Gotchas

- The page keeps its component from one record to the next: state of your own that belongs to a record is put back when `id` changes.
- A list read leaves out the lines of an order (`orders`); `NewOrder` reads them from `orders.item`.
- After a delete the form is closed before the page is left, else it would ask about edits to somebody who is gone (D96).
- Width `page`, not `content`: the orders need more than a column for reading.
