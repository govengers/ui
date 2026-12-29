---
date: 29.12.2026
workbook: maintain-collection
project: govengers/ui
outcome: done
duration: about 20 h, more than 250 agents with one job each, many of them at the same time
groomed: no
---

## Task
Treat the whole collection as a first draft: judge every piece and every page by eye and by code, make movement a normal part of it, build
sample applications people can click through, and make the site easy to choose from for a person and easy to build from for an agent.
The decisions are D129 to D207 in `docs/design.md`.

## What there is now
Counted in the code: `main` at `6693050`, and today. The work began on an unmerged branch that already had eight pieces, one module, three
recipes, three guides and five looks more than `main`; they are part of today's numbers.

| | before | now |
|---|---|---|
| Pieces with a card (`ui/`, `ui/blocks/`) | 56 | 114 |
| Modules that pieces share (`ui/<name>.ts`, and the card of the tokens) | 4 | 32 |
| Page recipes | 6 | 10 |
| Guides in `patterns/` | 7 | 13 |
| Looks | 3, with the typefaces of the computer | 8, each with typefaces, state colours, chart colours and an amount of movement of its own |
| Sample applications | none | a small one that shows each look, and six whole ones with 53 views |
| Tests | 675 in 68 files | about 7,300 in 410 files |

The six are accounting, ERP, projects, documents, team chat and a fleet of agents. Each has a guided tour, a clock of its own and data that adds up.
`just ci` runs seven checks: types, the index against the cards, contrast (4,244 pairs of colours), lint (`UL-001` to `UL-024`), a project started from
the templates with every component in it, the tests, and the build, which stops at a dead link and at a page that is too long for an agent.

## How it was judged
1. Before anything was built, 17 judges went through the old pages, and two dozen published design guides became one list for whoever builds or judges
   (`workbooks/review-ui/checklist.md`). A judge opens the picture first and the code later, and judges nothing he has built.
2. A second judge followed on every family of pieces, every look and every application, then a model of another maker, with the pictures and the code, up to three rounds each.
3. The whole suite ran as if it were New Year's night, a leap day and both changes of the clock (`just test-hours`). The first run found eight tests that would have failed on such a night, the last
   one more: on the first of a month no customer is new yet.
4. When everything seemed finished, 13 fresh judges looked at 229 views: 4 blockers and 108 major faults. After the repairs 13 others looked at 244 views: 1 blocker and 65 major
   faults, all of them repaired since. Views below level 3 went from 51 to 34 between the two rounds. Nobody has given the views a level after the last repairs.
5. Four judges looked at nothing but movement, frame by frame: 81 faults, 48 of them major, four told twice. One was no fault, the other 76 were repaired; what is
   left of them stands in `TODO.md`.
6. Two agents that knew nothing got the address of the published files and a wish. One built the orders of a bicycle workshop from an empty folder, the other put a table, a chart and a dialog
   into a small application with styles of its own. Both worked. Their lists of what they had to guess became repairs of cards, guides and the copy command, and one of them found a save that was lost.

## What nobody saw until late, and why
- **A judge of still pictures sees no movement.** The pictures had passed, and `just look` takes them with movement off. On film a total lay over the rows for some frames, a toast went up and down again, a page
  jumped sideways as the assistant opened, and the second half of a double click paid the invoice that had come up under the pointer. Most of it had a few shared causes, in `ui/rows.ts`,
  `ui/motion.css`, `ui/place.ts` and `ui/focus.ts`.
- **A picture of a control at rest does not say what a finger gets.** A script held every kind of control and compared the picture before and during the press: about half of them showed nothing. One rule
  in `ui/base.css` answers for all buttons now (D204).
- **A tour is right in one look and points at nothing in another.** What a look folds away decides what stands on the page. One tour ended at step 7 in one look at one width. A script has walked all six to
  the end since, in eight looks at three widths. No judge has the patience for 144 walks.
- **A repair for one view is a fault in the next.** The notice about a lost connection was moved about a dozen times, each time out of the way of one more thing. Measured in every view of the samples it still lay on
  something in more than a hundred places on a phone. It needed another rule, a line of its own at the foot of the page (D203), not a further exception, and 440 lines went with the old one.
  In the same way a repair between the two rounds of judges put a sentence about a link under the first example of nearly every piece.
- **A demo that works says nothing about the example made from it.** The examples of `ListPage` were empty on the site and in every small picture of it, because the cutter had dropped a statement. The demo
  alone was fine, and that is what `just look` opens. Other faults were in the built page only (D131, D197).
- **A probe is wrong about itself first.** The script for the tours called all six broken, the one for links 291 dead (none is), the one for words over words found none on a page that was known to have
  some, and the one that measured what the notice covers counted every row that only scrolls past under it. Each was worth something after it had been tried on a known fault and on a sound page.
- **axe-core over all pages found little, but not nothing:** sample pages without a heading, tables of one page that shared a name, a heading level left out. What it still reports was looked at and left.
- **A test that waits a fixed time fails on a slow machine,** and with so many lanes every machine was one. Nine failed on Bun 1.5.0: most leaned on timers that also ran
  promises, one waited a fixed time, one had forgotten an `await`. Another failed in nine of fourteen runs under load, because the harness left the focus in a dialog that had closed, which no browser does. The version was pinned for six days; the suite passes on 1.4.4 and on 1.5.0 now, and the pipeline runs 1.5.0.
- **The published address is no build on one's own machine.** The first check of the live site, three browsers side by side, got it refused for the whole network for a quarter of an hour: a page
  was some 150 files, and the site is served with a limit. Shared files go together since, which halves the requests (D205). The pipeline ran Bun 1.5.0 while the lanes checked on 1.4.4: a
  test that had landed in the last hours was red only there, and so was a time field that could not read what newer language data writes, "21:30 น.". It is a fault people would have met.
- **A build that starts here can be blank there.** The repair of the point before was blank on the published site for six minutes: a rule about paths matched the folder in which the pipeline
  works. The version before was published again, and since then the pipeline opens the built site in a browser before it publishes (D207).

## What went wrong on first try
- Browsers on the machine itself -> hung on every page with text -> browsers in a Linux container (`just browser`)
- Each lane ran all checks before it landed -> too much for one machine -> one queue that stacks up to eleven lanes, checks the top once and, when it fails, looks for the lane that brought it
- `git reset --soft` onto a branch that had moved on, to make one commit -> the commit took back what others had landed -> rebase first; the queue refuses a file that returns to an older state
- `pkill` by a pattern, and ending "the server on my port" -> ended servers of somebody else -> a free port, the process id written down, and a look at its folder before it is ended
- The shared branch failed a check by itself -> the lanes that wanted to land looked guilty -> the queue tries the branch alone before it blames one
- The session ended in the evening with all lanes at work -> each went on from its own worktree and its file of decisions; what was not committed had to be read again first
- A whole suite in one process with a budget of two seconds -> more than ten minutes on a runner -> four workers, and a harness that puts back what a file changes (D174)

## Instructions that were wrong or missing
- `workbooks/review-ui/stages/03-checklist`: asked for a walk through the page, not for a look at what moves (fixed now: yes)
- `workbooks/review-ui/stages/04-verdict`: did not say who looks again after a repair (fixed now: yes)
- `workbooks/maintain-collection/stages/01-place`: did not say when an exception is one too many (fixed now: yes)
- `workbooks/maintain-collection/stages/02-build`: did not say how a test waits (fixed now: yes)
- `workbooks/maintain-collection/stages/04-gates`: knew neither film nor tours nor the published page, and trusted every script (fixed now: yes)

## Time sinks
- Files that every lane changes. The queue writes `INDEX.md` anew at each landing; decisions stood in one file for each lane and came into `docs/design.md` together, near the end.
- The film, the held press and the tours came last, and each brought a round of repairs into pieces that were finished.

## Suggested improvements (for grooming)
- script: a `just` command that films a press, and one that walks the tours of the samples in every look. The scripts of this run lie outside the repository.
- workbook, for a run with many lanes: film, press, tours, built page and a stranger with the published files in the first round of judging, not in the last hours; movement judged by somebody who judges nothing else.
- workbook, for a run with many lanes: a fault found in one view is measured in all of them before it is repaired in one.
- not tried by anybody: Safari on a real device, a screen reader, a real phone, paper from a printer (`TODO.md`).
