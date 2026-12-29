---
name: tempo
tier: primitive
group: Modules
line: The look's time and curve for what a script moves, and nothing where motion is reduced
intent: [animate, web animations, duration in ms, easing, flip, reduced motion in script]
uses: []
livewire: false
status: ready
laws: [doherty-threshold]
---

# tempo

Reads the motion tokens for `element.animate()`: a duration in ms, a curve, or `undefined` where the person wants nothing
to travel. A single file, `ui/tempo.ts`.

## When to use it

- Something goes from where it stood to where it stands, and only a script knows both places.

## Use something else when

- The way is known beforehand, or something only comes and goes: the classes of `motion.css`, see [tokens](tokens.md).
- The rows of a list change places: [rows](rows.md), or `<TransitionGroup name="ui-list">`.

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `tempo.ts` | to change it | the behaviour |

Do not load:

| Skip | Why |
|------|-----|
| `tempo.test.ts` | tests are not copied and not needed to use it |

## Functions

| Function | What |
|----------|------|
| `tempoOf(element, time?, ease?)` | `{ duration, easing }` from `--ui-duration` and `--ui-ease`, or the tokens you name; `undefined` with reduced motion and in an engine without `animate` |
| `msOf(time)` | a CSS time in ms, `'200ms'` and `'.2s'` alike; 0 for what is none |

```ts
const before = box.getBoundingClientRect()
await change()
const tempo = tempoOf(box)
if (tempo) box.animate([{ translate: `${before.left - box.getBoundingClientRect().left}px 0` }, { translate: '0 0' }], tempo)
```

## Gotchas

- Never `parseFloat` a time token: the built CSS says `.2s` where the source says `200ms`, and the way is over before
  anybody saw it. In development everything looks right.
- A token that is a `calc()` or a `max()` reaches a script as that text, and is 0 here: name one that is a plain time.
  Times an element has in its style (`transitionDuration`) are worked out: give them to `msOf`.
