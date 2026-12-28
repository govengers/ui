# Stage 04: verify

## Input
The project after `03-contract`.

## Process
1. `bun run check`, `bun run lint`, `bun run build`: clean, as they are in every fresh project.
2. `bun run dev`. Look at the first page at 1280 and 390 px, light and dark: the frame of the look, its own letters
   (`document.fonts` holds a loaded face of the first family in the preset), the areas, no error in the console, nothing that
   scrolls sideways. With `--livewire`: `/` leads to the sign-in and back.
3. A preset of the project's own: every pair of colours passes, `bun <checkout>/scripts/contrast.ts` run in a folder that holds
   `ui/tokens.css` and `ui/presets/<name>.css`.

## Output
```
check, lint, build: clean   contrast: <n>/<n>|the look's own
seen: 1280 and 390, light and dark: <what was wrong|nothing>
```

## Completion
Report in one message: the look and why, what is there, what is open in `DESIGN.md`, how to start it, and the next step:
the first list, `build-page`. Then proceed to `05-learn`.
