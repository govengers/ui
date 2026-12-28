# Stage 04: verify

## Input
The project after `03-contract`.

## Process
1. `bun run check`, `bun run lint`, `bun run build`: clean, as they are in every fresh project; with `--livewire`, once `src/api/` is generated.
2. `bun run dev`. Look at the first page at 1280 and 390 px, light and dark: the frame of the look, its own letters
   (`document.fonts` holds a loaded face of the first family in the preset), the areas, no error in the console, nothing that
   scrolls sideways. With `--livewire`: `/` leads to the sign-in and back.
3. A preset or a colour of the project's own: `bun run contrast` measures what `src/main.ts` loads. Every pair passes.

## Output
```
check, lint, build: <clean|not run, because ...>   contrast: <n>/<n>|the look's own
seen: 1280 and 390, light and dark: <what was wrong|nothing>
```

## Completion
Report in one message: the look and why, what is there, what is open in `DESIGN.md`, how to start it, and the next step:
the first list, `build-page`. Then proceed to `05-learn`.
