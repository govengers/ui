---
name: stage
tier: primitive
group: Modules
line: Says whether this is a development system or production, and who sees a tool that is meant for developers
intent: [environment, dev and prod, staging, development only, developer tool, feature for admins, production switch, meta stage]
uses: []
livewire: false
status: ready
laws: [postels-law]
---

# stage

One build runs on every system, so the page has to know where it is. `stage` is `dev` while Vite serves the
application and where the server says so, and `prod` everywhere else: what nobody has said is production, and no tool for
developers is open to customers by mistake. A single file, `ui/stage.ts`.

## When to use it

- A tool for developers in the application itself: [Commentary](blocks/Commentary/Commentary.md).
- Something that test data allows and real data forbids: "Fill with examples".

## Use something else when

- Signing in as somebody on a development system: [DevLogin](blocks/DevLogin/DevLogin.md), whose server decides.
- A right of a person is the server's to check: the roles in [session](session.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `stage.ts` | to change it | the order of what is asked |

Do not load:

| Skip | Why |
|------|-----|
| `stage.test.ts` | tests are not copied and not needed to use it |

## Functions

| Name | What |
|------|------|
| `stage` | `dev` or `prod`, asked once when the page starts |
| `isOpen(to, admin?)` | whether a tool is there for this person. `to` is `dev` (development systems only), `admins` (there, and in production for administrators) or `false` (nowhere) |
| `stageOf(developing, said)` | the rule itself, for a test |

## How a deployed system says it

The dev server needs nothing. A deployed development system runs the same build as production, so its Go server writes one line into the
`<head>` of `index.html` when it hands it out, from its own configuration (`STAGE=dev`):

```html
<meta name="stage" content="dev">
```

```ts
import { isOpen } from '@/ui/stage'

const admin = computed(() => session.identity.value?.roles.includes('admin') ?? false)
const shown = computed(() => isOpen('admins', admin.value))
```

## Gotchas

- It hides, it does not protect: everybody can write the line into their own page. What a tool may read or change is
  the server's to decide.
- Load what only developers see with `defineAsyncComponent` behind `isOpen`: in production nobody downloads it.
- Not at build time: a variable of the build makes two builds, and the one that was tested is not the one that ships.
