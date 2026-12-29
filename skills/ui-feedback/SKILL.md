---
name: ui-feedback
description: Work through feedback somebody spoke into the application with the Commentary tool, or wrote in it - read what was said and pointed at, do the quick fixes at once, list the larger tasks. Use on "work through my feedback", "I have recorded feedback", "take my commentary", "listen for my feedback", "ui-feedback", or when a file commentary-*.json or a folder .feedback/ is named.
---

# ui-feedback

The way in to the `work-through-feedback` workbook.

1. The workbook: `docs/ui/workbooks/work-through-feedback/CONTEXT.md` in the project, else `workbooks/work-through-feedback/CONTEXT.md` in a checkout of govengers/ui.
2. Its stages in order from `01-read`. The quick fixes are done without asking, larger tasks are only listed.
3. "Listen for my feedback": run `bun run commentary wait` in the background. It ends when somebody has spoken and names the file; work through it, then run it again, until the human says stop.
