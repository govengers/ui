---
name: Activity
tier: block
group: Records
line: Who did what when on a record, by day, with old and new values and comments
intent: [new since last visit, activity feed, history, timeline, audit trail, audit log, change log of a record, comments, who changed this, agent run log, events]
uses: [Avatar, Banner, beyond, Button, changed, Disclosure, due, format, Icon, now, Skeleton]
livewire: false
status: ready
laws: [serial-position-effect, law-of-similarity]
---

# Activity

What has happened to a record, by day: person, verb, object, the old value struck out before the new
one. What somebody said has their face and stands in full; a change is one quiet line. A line shows where one
was last here. The older entries wait behind one press. With `order="newest"` what a colleague adds waits while somebody reads, until they ask for it or add an entry
of their own; else it stands at the end.

## When to use it

- The history of an order, an invoice, a document, an issue, with the comments on it.
- What an agent or a job did and is doing: the last entry runs until it is done.

## Use something else when

- Where the record stands and what may happen next: [WorkflowStatus](../WorkflowStatus/WorkflowStatus.md).
- Who has to agree, in which order: [ApprovalRoute](../ApprovalRoute/ApprovalRoute.md).
- News from many records for one person: [NotificationInbox](../NotificationInbox/NotificationInbox.md).
- What is new in the application: [Changelog](../../../pages/Changelog/Changelog.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `activity.ts` | always | the types |
| `Activity.vue`, `ActivityRow.vue`, `arrivals.ts` | to change it | the list, one entry, which entries stand open and which wait |
| `ui/tokens.md` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `Activity.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `entries` | `readonly ActivityEntry[]` | required | in any order; it sorts them by `at` |
| `order` | `'oldest' \| 'newest'` | `'oldest'` | `oldest` reads as a story and ends where the next word is written; `newest` answers "what happened last", for a side column |
| `limit` | `number` | `10` | how many stand open at first, always the newest. Where that would hide only one or two, all are shown |
| `older` | `number` | `0` | how many still older ones the server has; the Button counts them, asks with `older` and turns until they are in `entries` |
| `seen` | `string` | - | ISO time of the reader's last visit, `v-model:seen`: a line "You were last here yesterday, 17:40" stands at its place, and all that is newer is open, also beyond `limit`. When all of them are newer there is no line, and all are open. Read once, when the record is opened: give the list `:key="record.id"` and have `seen` before the entries |
| `me` | `string` | - | the reader's own name, as it stands in `by`: with it a colleague's entry waits also while a call of the reader's is on its way |
| `label` | `string` | `ui.activity` | its name for assistive technology |
| `loading` | `boolean` | `false` | placeholders while there are no entries; entries that are there stay |
| `error` | `string` | - | why it could not be read; the entries that are there stay under it |

`ActivityEntry` (`activity.ts`):

| Field | What |
|-------|------|
| `id`, `at` | its key and its ISO time; of a running one when it began. A day alone, `2027-01-12`, where no time is known: none is shown |
| `by` | a name, or `{ name, src? }`. Leave it out when nobody did it: the sentence stands alone |
| `what` | the rest of the sentence after the name, in the past: `'moved {object} to Friday'`. `{object}` is where the object stands; without it the object comes last |
| `object` | `{ label, to?, href? }`, a link when it points somewhere; only together with `what` |
| `changes` | `{ field?, from?, to? }[]`, formatted for a reader; without `from` it was set, without `to` taken away |
| `text` | what somebody said, or why they did it |
| `result` | two or three words before the time: `'164 passed'` |
| `detail` | `{ label, text? }`, what is behind it, folded under the label |
| `icon`, `tone` | an icon in place of the dot; `success`, `warning` or `danger` for the few that must be seen |
| `running` | its mark turns (a comment keeps the face) and its time runs. Send `what` in the present until it is done, then in the past, with the same `id` |

With [Markdown](../Markdown/Markdown.md) (`node copy.mjs Activity Markdown`) in what people write:

```vue
<Activity :entries="history" :limit="8" label="History of SO-20418">
  <template #text="{ entry }"><MarkdownView :source="entry.text!" /></template>
</Activity>
```

## Events

| Event | Payload | When |
|-------|---------|------|
| `older` | none | the Button was pressed and `older` is above 0: put the older ones into `entries` |
| `retry` | none | the Button beside the `error` was pressed |
| `update:seen` | `at` | the time of the newest entry the reader has had before them: keep it as the next `seen`. It comes once the newest end of the list has been on the screen, in a tab that is looked at: who leaves a long history half read finds the rest marked as new again. What waits behind "2 new" is not among them either |

## Slots

| Slot | Props | Content |
|------|-------|---------|
| `mark` | `{ entry }` | in place of the face, the icon or the dot |
| `text` | `{ entry }` | how what was said is drawn: a MarkdownView |
| `detail` | `{ entry }` | what is folded behind an entry with a `detail`: a diff, a table |
| `end` | `{ entry }` | before the time, which ends every row at one edge: a Menu on one's own comment, a ghost Button `size="sm"`. It makes the row no higher; in a narrow pane it stands under the time |
| `empty` | none | in place of the sentence when nothing has happened yet |

## Motion

By the shared `ui-list` movement. The days and the entries in them make room, and the new one fades in when its place
is free; below the last one it comes at once. The first one of a day comes with the name of the day, and the last one
takes it along. When a running one is done, its words and its mark change in place. Nothing moves on the first paint,
nor when the entries of another record come.

New ones and a reader:

- `newest`: while the pointer or the focus is in the list, or its start has scrolled away, they wait behind
  "2 new" at the top. Otherwise they come in.
- `oldest`: they come in at the end, below what is read. Is the end under the edge of the screen, the
  Button at the bottom says so and leads there.
- What the person did in this page (`useSubmit`, `useUndo`, or `own()` of [changed](../../changed.md))
  comes in at once.

## Texts

`ui.activity`, `ui.activityEmpty`, `ui.activityOlder`, `ui.activityNew`, `ui.activityNewShort`, `ui.activitySeen`, `ui.changeFrom`, `ui.changeTo`,
`ui.changeGone`, `ui.today`, `ui.yesterday`, `ui.running`, `ui.retry`.

## Agent

A region with its label; each day an ordered list named by the day, each entry a list item with
`data-entry="<id>"`. The time is a `<time datetime>` with the full date in its title. What arrives by itself, and
what was running and is done, is said once through a polite status.

## Gotchas

- The page's language decides where the object stands. With vue-i18n hand the place through:
  `t('history.moved', { object: '{object}' })`.
- The field for the next comment is the page's and stands after the list, with `order="oldest"`.
- Say what happened, not what was called: "moved the delivery", not "updated deliveryDate". Changes of
  several fields in one save are one entry with several `changes`.
- Keep `seen` for each person and record, on the server or in the browser, and bind it with `v-model:seen`. Do not write the time
  at which somebody leaves: what came last and was never looked at would count as seen. The line stays where it was while one is here.
- A day alone cannot tell a second entry of that day from one that was there: hand the time at which it was entered where it has to
  count as new.
- A name is semibold where somebody else goes on; while the same person does, it is quiet.
- It is at most 40rem wide, or the times stand too far from their sentences.
- Its list is not a log that follows its end. For a conversation in a box of its own take MessageList.
