---
name: NotificationInbox
tier: block
group: Messages
line: A bell that counts what waits for you, and a panel with the news of the last days behind it
intent: [unread, mark as read, mentions, notifications, notification bell, inbox, unread count, mark all read, alerts menu, approvals waiting]
uses: [Avatar, Banner, Button, EmptyState, Icon, Popover, Sheet, Skeleton, dates, due, focus, format, now, rows, steady, submit, Toast, failure]
livewire: true
status: ready
laws: [selective-attention, zeigarnik-effect, fittss-law]
---

# NotificationInbox

What happened while the person was elsewhere. What waits for their answer stands on top until it is settled; the rest is
news, by day. One press on a row leads to the thing and marks it as read. New ones move no row while somebody reads, and
the number on the bell is the one the rows say, from the press on. On a phone it is a Sheet from below.

## When to use it

- Things that others do and that concern this person: a request, a mention, a payment, a failed import.
- Once per application, in the actions of the top bar.

## Use something else when

- The answer to the person's own action: [Toast](../../Toast/Toast.md).
- Something that holds for everybody right now: [Banner](../../Banner/Banner.md).
- What happened on one record: [Activity](../Activity/Activity.md).
- What is new in the application itself: [WhatsNew](../WhatsNew/WhatsNew.md).
- Work that is planned and taken up in an order: a page with a list, [SearchTable](../SearchTable/SearchTable.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `inbox.ts` | always | the types of a row and its signs |
| `NotificationInbox.vue`, `useInbox.ts`, `InboxList.vue`, `InboxRow.vue` | to change it | the bell and its panel, reading and counting, the rows |
| the cards of `Popover`, `Sheet`, `EmptyState` | when their props show up here | what the parts do |
| `ui/tokens.md` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `NotificationInbox.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `target` | `LiveTarget<Query, ListResponse<Item>>` | required | the person's notifications, e.g. `live.notifications`; its default sort must be newest first |
| `count` | `LiveTarget<NoParameters, { unread, needsYou? }>` | none | the numbers of the server; without it the bell counts the loaded rows and says `20+` where there are more |
| `needsYou` | `(item) => boolean` | none | whether somebody waits for this person. With it the bell counts those, and news is a dot |
| `signs` | `(item) => NotificationSigns` | none | `by` (a face), `icon`, `failed`, `due` (of two that wait the one due sooner stands above); without it a row is words only |
| `markRead` | `MutationTarget<{ id }, undefined, Item>` | required | answers the row; give it an `upserts` effect on the target |
| `markUnread` | `MutationTarget<{ id }, undefined, Item>` | none | takes that back: a row can be marked as unread, and "Mark all as read" be undone |
| `markAllRead` | `MutationTarget<NoParameters, undefined, unknown>` | required | marks every unread row, also those not loaded; what came while the panel was open comes in with it |
| `limit` | `number` | `20` | rows loaded at once; "Show older" adds as many |
| `to` | `RouteLocationRaw` | none | the page with all of them |

`Item` is `NotificationLike`: `{ id, title, body?, route?, createdAt, readAt: string | null }`, and whatever else the server's
row has. Write the `title` as the whole message: "Mirela Popescu asks you to release Gasthof Zur Linde".

`open()` and `close()` are exposed, for a key or a Toast that leads here.

## Keys

| Key | Does |
|-----|------|
| Up, Down, Home, End | to the same control of another row; a row that leads nowhere is reached at its mark |
| Tab | every row and its mark |
| Enter | goes there; with Cmd or Ctrl in another tab, and the panel stays |
| Escape | closes, the focus goes back to the bell |

## With livewire

```ts
live.notifications               // list, default sort -createdAt, scoped to the caller
live.notificationCount           // object read { unread, needsYou }, Tables: notifications
calls.markNotificationRead       // POST /notifications/{id}/read, effect upserts notifications
calls.markNotificationUnread     // DELETE /notifications/{id}/read, effect upserts notifications
calls.markAllNotificationsRead   // POST /notifications/read
```
```vue
<NotificationInbox :target="live.notifications" :count="live.notificationCount"
  :needs-you="(item) => item.open" :signs="signsOf"
  :mark-read="calls.markNotificationRead" :mark-unread="calls.markNotificationUnread"
  :mark-all-read="calls.markAllNotificationsRead" :to="{ name: 'notifications' }" />
```

A mark shows at once and is given back when the server refuses it. The sentence about that, and about rows that could not
be read again, stands below the rows, so that none of them moves; refused after a press on a row has led away and closed the panel, it is a
[Toast](../../Toast/Toast.md), for which the page has its one `<Toast />`. With `to`, "All notifications" stands below the rows as well, in sight however long the
list is. The number follows the press and is the
server's again as soon as its count has caught up, so it never goes up for a moment in between. A refusal, or another
person signing in, forgets what was marked here. When Undo of all of them goes through for a part only, that part is unread again and
Undo stands there for the rest.

## Motion

The panel grows out of the bell. Rows slide only when the person lets new ones in or something is settled, and then it goes from those that wait to its day ([rows](../../rows.md)); what new ones push off the end of the page stays as long, too. The number
changes without a pulse.

## Agent

The bell is a button named "Notifications, 2 wait for you, 3 unread". The marks carry `data-action` = `markRead.name` or
`markUnread.name`, "Mark all as read" `markAllRead.name`, and Undo in its place `markUnread.name`. An arrival is read out politely with its title, more than three at once as a number.
A row that is settled by somebody else while it has the focus keeps it where it goes.

## Gotchas

- `needsYou` is a fact of the record, not of the reading: reading a request does not settle it. Let the server set it back
  when the answer is given, by whomever.
- Send `needsYou` in the count, too: with it older pages are loaded until every one that waits is in the panel. When the count could
  not be read, or there is none, and there are older pages, the bell says "2+".
- There is no deciding in the panel. The row leads to where the facts are.
- "Undo" is offered only while every row that was marked is loaded, and without a `count` only where all rows are; otherwise a part would stay read.
- A row without `route` is no link: for news that leads nowhere, like a finished import. It says its whole `body`, and so does one that waits; the others two lines of it. Better give it a place to go.
- Every notification costs attention. Leave out what the person did themselves, and put together what belongs together
  ("4 orders were paid") on the server.
