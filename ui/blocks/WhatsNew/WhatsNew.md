---
name: WhatsNew
tier: block
group: Messages
line: After an update, once: what is new and the way there, in the corner of the page
intent: [release notes, what's new, changelog popup, new features, announce a feature, once per user, product update]
uses: [Button, Dialog, focus, format, Icon, modal, releases]
livewire: false
status: ready
laws: [paradox-of-the-active-user, peak-end-rule, selective-attention]
---

# WhatsNew

What a person can do now that they could not do at their last visit. A small panel comes into the lower corner when the page
is at rest: the name of the release, one sentence, a Button that leads to the thing, and at most two more. It takes no focus
and covers no work. All changes, also those of versions that were skipped, are one press away, and a menu can bring them back.

## When to use it

- After a new minor version with something people can use: a line of `changelog/` with an item under Features.
- Once per application, in the shell, after sign-in.

## Use something else when

- A new version waits to be loaded: [UpdateHint](../UpdateHint/UpdateHint.md).
- Something happened in the data: [NotificationInbox](../NotificationInbox/NotificationInbox.md).
- The way through a task is shown step by step: [Tour](../Tour/Tour.md).
- All versions on a page: [Changelog](../../../pages/Changelog/Changelog.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `ui/releases.md` | always | how the files are written, and how an item leads somewhere |
| `WhatsNew.vue`, `WhatsNewItem.vue`, `whatsNew.ts` | to change it | the panel and the dialog, one change, what was seen |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `WhatsNew.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `version` | `string` | required | the running build, `import.meta.env.VITE_APP_VERSION`; a build without a number (`development`) shows nothing by itself |
| `releases` | `ReleaseLine[]` | required | `parseChangelogs(files).lines` |
| `v-model:open` | `boolean` | `false` | all changes in a dialog: for a lasting "What's new" in the account menu |
| `readSeen` | `() => string \| undefined \| Promise` | `localStorage` | the line this person saw last. A setting of the user makes it once per person, the default once per browser |
| `writeSeen` | `(line: string) => void \| Promise` | `localStorage` | keeps it |
| `storageKey` | `string` | `ui.whatsNew` | the key of the default memory |
| `to` | `RouteLocationRaw` | none | the page with all versions, "Earlier versions" in the dialog |

`whatsNew.ts` exports the default memory (`readSeen`, `writeSeen`, `resetWhatsNew`) and `linesSince`.

## Slots

| Slot | Props | Content |
|------|-------|---------|
| `picture` | `{ line }` | a picture of the newest thing, at the top of the panel; not on a phone. Look at `line.line` and show nothing for a version without one |

## Events

| Event | Payload | When |
|-------|---------|------|
| `close` | none | the panel is gone, and `writeSeen` has answered. When it failed the line comes once more at the next visit |

## When it comes and goes

It comes 1.2 s after the page is there, not over a dialog and not while a phone's keyboard is up. It is seen, and never comes
again, once it was closed, a link in it was followed, or all changes were opened, from a menu before it came, too. Read in another
tab meanwhile, it does not come: the memory is asked once more before it does. Somebody who leaves it alone for ten
seconds and goes on to another page has seen it, too. A first visit is no news: the running version is stored without a word.

## What it says

The name of the release is the name of its first new thing. The sentence under it is the one of the release, or that first
thing in its own words, never both. A first thing that is not for everybody says for whom before it. Its link becomes the Button; without one, "All changes" is it, for a
Button under these words that led to another thing would mislead.
On a phone it is the name, the sentence and the two Buttons. Toasts come above it.

In the dialog the newest release is the title, and the ones before it are chapters: every version since the last visit, also one that
only put something right, and also when the running one is of that kind and does not come by itself. A patch the changelog knows and the running build does not have is left out.

## Per person

```ts
const readSeen = async () => (await pair.value.client.read(reads.mySettings, {})).whatsNewSeen
const writeSeen = (line: string) => pair.value.connection.call(calls.updateMySettings, {}, { whatsNewSeen: line })
```
```vue
<WhatsNew :key="user.id" v-model:open="allChanges" :version="version" :releases="releases" :read-seen="readSeen" :write-seen="writeSeen" />
```

The `key` makes it a new one when somebody else signs in: whom it was read for is asked once, when it is mounted.

## Motion

It grows out of its corner in 200 ms, once. Nothing in it moves.

## Agent

A region named by the release, announced politely. It changes no data, so it has no `data-action`. Its links are links.

## Gotchas

- Write the title as the thing a person gets ("Saved filters"), not as the work that was done. It is the headline.
- Let the first item under Features be the one the title names, and end it in a link: `[Open the customers](/customers)`. The
  words of the link stand on the Button, so say what happens. Without a way there it is only read.
- A patch never brings it. To announce something, cut a minor with an item under Features.
- A memory that cannot be read, now or in the moment before it comes, counts as unknown: it stays silent instead of coming at every load.
- It sets `--ui-toast-lift` on `<html>` while it stands, on top of what a stylesheet of the page says there.
