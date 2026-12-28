# Stage 04: verify

## Input
The project after `03-wire`.

## Process
1. `bun run check` and `bun run lint`: clean.
2. A primitive: that is enough. Anything else: look at its first use, light and dark, at 1280 and 390 px. A piece that reads data
   shows rows or its empty state, never a skeleton for ever.

## Output
```
check: clean   lint: clean
seen: <piece shows rows|empty|n/a>
```

## Completion
Report the pieces with their commit, what was brought up to date or merged, and what a server still has to give. Then
proceed to `05-learn`.
