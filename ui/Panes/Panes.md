---
name: Panes
tier: layout
group: Frame
line: A list, what is open and its details side by side, one at a time on a phone
intent: [split view, master detail, list and detail, three panes, resizable panels, splitter, side panel, inspector, thread, mail layout, two-pane layout]
uses: [Button, Icon, Tooltip, fit, focus, rows, shortcuts]
livewire: false
status: ready
laws: [law-of-common-region, jakobs-law, fittss-law, law-of-proximity]
---

# Panes

The frame of a mailbox, a desk for approvals, a chat, a document with its comments. Up to three panes that each
scroll for themselves. Its own width decides, not the screen: where all fit they stand side by side, with less
room the side one takes the place of the list, and on a phone there is one at a time with an arrow back. People drag the lines
between them, and put a pane away that they do not need.

## When to use it

- Things are worked through one after the other, and what one holds is more than a row can say.
- What is open has something beside it to look things up in: details, a thread, a preview.

## Use something else when

- A look at one record now and then, from a table: [DetailDrawer](../blocks/DetailDrawer/DetailDrawer.md).
- Areas of the application: [AppShell](../AppShell/AppShell.md).
- Views of the same thing, one at a time: [Tabs](../Tabs/Tabs.md).
- Parts of a page that are read together: Cards in a grid, [Card](../Card/Card.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Panes.vue`, `PaneHead.vue` | to use it: skim; to change it: read | who goes where, the focus; the buttons a head has by itself |
| `PaneFoot.vue` | to use it: skim | the foot |
| `panes.ts` | to change when what stands beside what | the sums |
| `Pane.vue`, `PaneRule.vue`, `Panes.css` | to change them | one pane, the line that is dragged, places and motion |
| `back.ts`, `cover.ts` | to change what a phone does | the step in the history, the whole screen |
| `stays.ts` | to change what a closed one shows on its way out | the picture of it |

Do not load:

| Skip | Why |
|------|-----|
| `Panes.demo.vue` | the gallery; only for a change to the demo |
| `*.test.ts` | tests are not copied and not needed to use it |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `list` | pane | none | what one chooses from. Leave it out for a page with something beside it |
| `main` | pane | required | what is open |
| `side` | pane | none | what belongs to it. It is there while its slot is |
| `v-model` | `list`, `main` or `side` | the first | where the person is: on a phone the one on the screen; `side` also where not all fit and it is there. Set it to `main` when something is opened |
| `over` | `side` or `list` | `side` | which one comes only when it is called where not all fit |
| `covers` | `opened` or `always` | none | on a phone: `opened`: what is opened slides over the whole screen, the bars of the [AppShell](../AppShell/AppShell.md), too, like a conversation in a chat. `always`: the first one does so as well, on a page that was opened itself |
| `remember` | string | none | the key in localStorage that keeps the widths and what was put away |

| Of a pane | Notes |
|-----------|-------|
| `label` | its name: "Back to Jobs", "Width of Jobs" |
| `size`, `min`, `max` | in rem. List 20, 14, 32; side 22, 16, 36; the main one has `min` alone, 28 |
| `folds` | not `main`: people can put it away and get it back |
| `closes` | `side` alone: it was opened and is closed for good, like a thread |
| `called` | `side` alone, `page`: a button of the page opens it with `open('side')`, beside the others in the PageHeader, and the main pane gets no head for one. Closed, it gives that button the focus back. On a phone the head has its button all the same |
| `of` | what it shows, the id: with another one it starts at its top, and the second half of the double press that opened it does nothing in it |
| `bare` | no padding and no scrolling, what stands in it brings both: a [MessageList](../blocks/MessageList/MessageList.md) with a Composer |

With 70rem of its own all three stand side by side. With less there are two: the list and the main one, or, once it was
called, the side one in the place of the list, so that what is open and what belongs to it are read together. Its X, Escape
or the way back to the list bring the list again. Where the main and the side one do not fit either (under 44rem, or without
a list), and with `over="list"`, the one that is called lies over the main one until somebody goes on there; a list goes with a
press or the focus in the side one, too, and with a press elsewhere on the page. Under 42rem
there is one at a time. A list and a main one alone change at 42rem; with your own sizes it is their sums.

## Events

| Event | Payload | When |
|-------|---------|------|
| `close` | `'side'` | a pane that `closes` was closed, also by going on beside it: take away what was open, and its slot |

## Slots

| Slot | Props | What |
|------|-------|------|
| `list` | `{ room }` | a PaneHead and an [ItemList](../ItemList/ItemList.md), from edge to edge |
| `main` | `{ room }` | a PaneHead, the content, a PaneFoot |
| `side` | `{ room }` | the same; with `v-if` it comes and goes |

`room` is `wide`, `medium` or `narrow`.

```vue
<Panes v-model="pane" :list="{ label: 'Jobs', folds: true }" :main="{ label: 'Job', of: current }" :side="{ label: 'Customer', folds: true }" remember="jobs.panes">
  <template #list><PaneHead title="Jobs" :count="12" /><ItemList v-model="current" label="Jobs" :groups="groups" @open="pane = 'main'" /></template>
  <template #main><PaneHead :title="job.title" /><JobText :job="job" /><PaneFoot><Button variant="primary">Ready</Button></PaneFoot></template>
  <template #side><PaneHead :title="job.customer" /><CustomerFacts :job="job" /></template>
</Panes>
```

### PaneHead

It stays while the pane scrolls, and has by itself what the room asks for: the arrow back, the button that gets
a pane back, the one that puts it away, the X. A pane without one gets one when it needs such a button.

| Prop | Notes |
|------|-------|
| `title` | an h2. Two lines, or one with a `subtitle`; cut, a Tooltip says the whole of it |
| `subtitle` | one line; cut, a Tooltip says the whole of it |
| `count` | behind the title |
| `level` | 1, 2 or 3, of the heading; 1 where the pane is what the page is about and no PageHeader stands above it |

Slots: `title`, `subtitle`, `lead` for an Avatar before them, `actions` for Buttons, ghost, two at most.

### PaneFoot

Buttons or a field in the default slot; it stays at the bottom while the pane scrolls. Toasts stand above it.

## Functions

`open(name)` and `close(name)` do what the buttons do; `open('main')` also when a row was chosen in a list that lies over the main one
and the model stays `side`: the list goes; `room` is the one of the slots, for a page that shows less beside them;
`isSeen(name)` says whether a pane is on the screen, for what need not be said twice.

## Keys

| Key | What |
|-----|------|
| J, K | with an [ItemList](../ItemList/ItemList.md) as the list: the next one, the one before it, also while one reads what is open |
| Escape | closes the side one where it was called or `closes`, also while one writes in it; else back to the list, to the row that is open. Where the list was put away it is left to others |
| Right, in the list | to what is open |
| Left, Right on the line | a rem; four with Shift |
| Home, End on the line | as narrow, as wide as it gets |
| Enter on the line | puts the pane away, or back to its first width where it cannot be |
| double press on the line | its first width |

The focus goes along: to the title of what was opened, back to where the person was when it is closed. Where the one
that is open changes and with it goes the button that was just pressed, it goes to the title of the next one. Where the
button stays, the title of the next one is said.

On a phone Back, or the swipe for it, closes what is open instead of leaving the page. A page whose address says what is
open has its own steps, and Panes adds none. So on a phone it writes what is opened with `push`: with `replace`
there is no step at all, and Back leaves the page.

## Motion

On a phone the next pane slides in from its side over the one before it, and back out. A pane that is called,
is put away or comes with its slot slides from its own edge; the others have their new width at once. Every way
can be turned round halfway. What is closed keeps what it showed until it is gone, also where the page has another one
open by then, or none: nothing has to be held back for it. Nothing moves for a key on the line or when the window changes. Reduced motion fades.

## Agent

Each pane is a region with its `label` and `data-pane`; those out of sight are `inert`.

## Gotchas

- It fills the height its parent gives. In a page: [Page](../Page/Page.md) with `width="fill"`, where it goes
  from edge to edge under the PageHeader.
- Where people send links, let the route say what is open and give the rows a `to`. The step for Back stands at the
  same address and is not a link.
- The margin in a pane is that of the page, at most 24 px, and under a PageHeader exactly it. `--ui-page-p` on
  `.ui-pane` sets another one, for what stands in it, too.
- On a phone a PageHeader above the panes takes its height from every one of them and stays. As the first thing in
  `#main` it scrolls away with it, on the ground of the pane.
- With text at twice its size on a phone the head and the foot go with the page, or they would fill the screen.
- The panes that are out of sight stay as they are: their scroll, their fields. Do not load for them what only
  the open one needs: `room` says how many are there.
- Set the model together with what opens a `side` that `closes`, or on a phone nothing is seen to happen, and
  the focus stays behind. For what comes by itself, a draft an agent has written, leave the model alone and give the slot: the model
  takes the focus along, and the next word somebody types goes elsewhere.
- What is written in a pane belongs to what is open in it: give a [Composer](../blocks/Composer/Composer.md) a `draft-key` with the
  id, or half an answer goes to the next one.
- A button that goes on to the next one ("Ready") needs a way back: `change` of [undo](../undo.md).
- A button in a pane that leads to another page only navigates. Do not close the pane in the same press: the step
  back for it, 100 ms later, can call off a page that is slow to load.
- On paper stand the panes that were on the screen, each as long as what is in it, the one beside `main` at most 36 % of the sheet wide.
  Buttons of a PaneHead and the PaneFoot are left out. A page about one document prints that alone:
  [PageViewer](../blocks/PageViewer/PageViewer.md) with `main`.
- Panes in Panes: no.
