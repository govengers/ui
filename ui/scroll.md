---
name: scroll
tier: primitive
group: Modules
line: A box goes to a place in it in the time of the look, and stops under a hand
intent: [smooth scroll, scroll to, scroll into view, scrolling time, scroll animation, next page, jump to message]
uses: [tempo]
livewire: false
status: ready
laws: [doherty-threshold]
---

# scroll

`behavior: 'smooth'` takes more than half a second in Chrome whatever the look, a look that does everything in 120 ms as well. `glideTo()` takes a box
to a place in it in `--ui-duration` and on `--ui-ease`. A wheel, a finger, a press or a key on the box ends the way where
it is; the next way begins from there. With reduced motion the box stands there at once. A single file, `ui/scroll.ts`.

## When to use it

- A press leads to another place in the same box, and somebody waits for it: the next page, the message that was quoted.

## Use something else when

- A list keeps its place while rows come and go: [rows](rows.md).
- It moves with something that grows, as a conversation does: `reading.ts` of [MessageList](blocks/MessageList/MessageList.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `scroll.ts` | to change it | the behaviour |

Do not load:

| Skip | Why |
|------|-----|
| `scroll.test.ts` | tests are not copied and not needed to use it |

## Functions

| Function | What |
|----------|------|
| `glideTo(box, { top?, left? }, { glides?, time?, step? })` | to these values of `scrollTop` and `scrollLeft`, or to what a function answers, asked at every step. `glides: false`: at once. `time`: another token than `--ui-duration`. `step(there)`: called after each step, the last one is `there` |
| `halt(box)` | ends the way of a box where it is |
| `onTheWay(box)` | it is on such a way: what its `scroll` and `scrollend` events tell is nobody's doing |

```ts
glideTo(box, { top: box.scrollTop + row.getBoundingClientRect().top - box.getBoundingClientRect().top })
```

## Gotchas

- A way longer than two or three heights of the box is a blur nobody can follow: `{ glides: false }` there.
- Every step is a scroll of its own: `scrollend` comes in each frame, not once. Ask `onTheWay(box)` in its listener.
- A place given as numbers is worked out once. Where something above it can change its height meanwhile, as in a conversation, give a function.
- A box with `scroll-snap-type` snaps to its places on the way: leave it to the browser there.
