# Sample applications

`/app/<id>/` shows a whole application built from the pieces of this collection. The bar over it is
the site's own (`SampleFrame.vue`); the application runs under it in a document of its own, so its
phone and tablet layouts answer to the width chosen in the bar. `starter/` is the smallest example.

## A new one

1. A line in `index.ts`: `id` (folder and address, no name of a look), `name`, `job` in one sentence,
   the `look` it opens in (no two alike), `theme` and `density` where they are part of it, `now`, the
   moment every visit begins at, `load`.
2. `<id>/index.ts` with a default export of type `Sample` (`sample.ts`):

| Field | What |
|---|---|
| `routes` | the views. `meta.title` is the message key of the document title, or a function `(route) => key` where one view stands for several (`{number}` in the text is the parameter of the address); without it the first `h1` is the title, which is right for a record; `data-title` on the view says more where a part of the record is open. `meta.bare` leaves out the shell. Make a record the child of its list, then the area stays marked in the navigation. `meta.frame`, a name on the children of a view with a `RouterView` of its own, keeps that view while one goes between them. A view has one root element: it fades in as a whole, and takes the focus when what was pressed is gone |
| `navigation` | the areas as `{ name, label, icon }`, `name` being the route's; `match` with paths that belong to an area although they do not lie under its own, or it is not marked there |
| `messages` | `en` and `de`, below one key of its own (`starter.*`). English runs as `en-GB`, day before month and 24 hours (`locales` in `sample.ts`) |
| `company` | what stands behind the page in the document title |
| `world` | tables, reads and calls for the fake server: `demo/src/fake/world.ts`, shortest example `fake/tiny.ts`. Leave it out for a store of your own |
| `shell` | around every view; the default is `SampleShell`, which takes `counts` by route name and passes AppShell's slots on. A shell of your own wraps it |
| `story` | the guided minute, see below |

3. `bun test demo/src/samples` checks every entry of the list: routes, titles, both languages, every
   area opens, the story finds its targets. Add the sums of your own numbers beside it
   (`starter/starter.mounted.test.ts`); `testing.ts` opens a sample in a test.
4. `<id>.md` beside the folder, under 6 KB, for an agent that builds something like it: which view shows which
   pattern, with which pieces, in which file. `chat.md` is one; `guides.test.ts` holds that what each of them names is there.
   The site publishes it in `apps/<id>.md`, all but "Where a change goes"; a sample without one has its views listed from its routes.

## What is running: `useSample()`

`clock`, `show`, `look`, `theme`, `density`, `engine`, `signIn(user)`, `shortcutsOpen`, `showAround()` (the story from its first step), `startOver()`. One application
per document, so a store may call it at its top level.

- **Time.** `Date` is the clock of the sample: `new Date()` and `Date.now()` answer it in every piece.
  It starts at `now`, runs on, rests while the page is hidden. Plan what others do with
  `clock.after(ms, run)`, never with `setTimeout`: then a jump of the story brings it along and
  `?still=1` holds it back. Forward only: Vue drops events that are older than their listener.
- **States.** `show` is `normal`, `loading`, `empty`, `error`, `slow`, `offline` or `refuse`. A world
  answers all of them by itself. A store of your own reads `show`: the first four come with a fresh
  document, the last three may change while it runs. While `offline`, a view that is opened again gets what was
  read last, and one that was never read gets an `error` after two seconds (`lastReads.ts`): it has to say so.
- **Start over** loads the document again. Nothing has to be reset by hand, module state included;
  what a piece kept in `localStorage` is removed (keys that begin with `demo.` belong to the site).
- **Once per application.** The root has the toasts, `provideUndo()` and the ShortcutSheet: a view calls
  `useUndo()` and `useShortcuts()` and sets nothing up. `shortcutsOpen` opens the list from a menu. A call of
  a world answers an `undo` token, which `calls.undo` takes: that is the way back of a `change`.
- **Look.** `look.value` has the shell, the sign-in pattern and the recipes that suit the look on
  screen. It changes while the application runs and must not cost its state.

## The address

`look`, `theme`, `density`, `width`, `show`, `story`, `still` and `bare` belong to the bar. The router
of a sample never sees them, and a sample must not use them for itself. `?bare=1` is the application
without the bar, for pictures (`bun scripts/look.ts app/<id>/orders`; `--site` brings the bar) and thumbnails;
`?story=1` starts the story; `?still=1` lets nothing happen by itself.

## The story

Steps of `{ target, say, path?, look?, wait?, value?, until?, keys?, from?, when?, clock? }`. A step waits for a
press on its target, or for a change of its field when it has a `value`; the button in the bubble does the
same for whoever goes by keyboard. `look: true` only shows, `wait: true` goes on when the target has come (an
answer). `until` is for what has no button, a card that is moved: the step is over when that is there, however
it got there, and the button presses `keys` on the target (`['Space', 'ArrowRight', 'Space']`). `from` is the
thing where these keys begin: put elsewhere by hand, it is taken back first. `when` leaves a step out, on a
phone for instance. `clock` sets the time, for what happens "at half past five". It begins in a
fresh document, so every figure it names is the seed's.
