// The project somebody copies into: what is there, what was written, and in which state a file is.
// Every file that is written is remembered with a checksum (src/ui/copied.json), so a later
// `--update` knows which copies nobody has changed since.

import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

export interface Options {
  /** Print what would happen, write nothing. */
  dry: boolean
  /** Bring copies up to date that nobody has changed. */
  update: boolean
  /** Put the new version beside a file that differs, as `<file>.new`. */
  beside: boolean
}

const record = 'src/ui/copied.json'
/** Without the line that says which commit it came from: the same piece from two commits is the same. */
const bare = (text: string): string => text.replace(/^(?:<!--|\/\/|\/\*) govengers\/ui .*\n/, '')
const sum = (content: string | Uint8Array): string => createHash('sha256').update(typeof content === 'string' ? bare(content) : content).digest('hex').slice(0, 16)

export class Project {
  readonly written: string[] = []
  readonly updated: string[] = []
  /** There already, and not what would be copied: older, or changed here. */
  readonly kept: string[] = []
  /** A `.new` from an earlier start that somebody may be merging: it stays as well. */
  readonly unfinished: string[] = []
  private readonly sums: Record<string, string>
  /** What a dry run would have written: it reads that back, so it says what the real one does. */
  private readonly planned = new Map<string, string | Uint8Array>()

  readonly root: string
  private readonly options: Options
  constructor(root: string, options: Options) {
    this.root = root
    this.options = options
    this.sums = JSON.parse(this.read(record) ?? '{}') as Record<string, string>
  }

  has(path: string): boolean { return this.planned.has(path) || existsSync(join(this.root, path)) }

  read(path: string): string | undefined {
    const there = this.bytes(path)
    return there === undefined || typeof there === 'string' ? there : Buffer.from(there).toString('utf8')
  }

  private bytes(path: string): string | Uint8Array | undefined {
    return this.planned.get(path) ?? (existsSync(join(this.root, path)) ? readFileSync(join(this.root, path)) : undefined)
  }

  /** Writes a file of the collection, unless there is one that somebody may have changed. */
  copy(path: string, content: string | Uint8Array): void {
    if (!this.has(path)) { this.save(path, content); this.written.push(path); return }
    const now = sum(typeof content === 'string' ? this.read(path)! : this.bytes(path)!)
    if (now === sum(content)) return
    if (this.options.update && this.sums[path] === now) { this.save(path, content); this.updated.push(path); return }
    this.kept.push(path)
    if (!this.options.beside) return
    const merging = this.bytes(`${path}.new`)
    if (merging !== undefined && !Buffer.from(merging).equals(Buffer.from(content))) this.unfinished.push(path)
    else this.put(`${path}.new`, content)
  }

  /** Writes a file that was put together from the project's own. It counts as a copy nobody has changed only when it was one before: what a project wrote itself is never replaced. */
  save(path: string, content: string | Uint8Array): void {
    const before = this.read(path)
    if (before === undefined || typeof content !== 'string' || this.sums[path] === sum(before)) this.sums[path] = sum(content)
    this.put(path, content)
  }

  private put(path: string, content: string | Uint8Array): void {
    if (this.options.dry) { this.planned.set(path, content); return }
    mkdirSync(dirname(join(this.root, path)), { recursive: true })
    writeFileSync(join(this.root, path), content)
  }

  close(): void {
    if (!this.options.dry && this.has('src/ui')) writeFileSync(join(this.root, record), `${JSON.stringify(Object.fromEntries(Object.entries(this.sums).filter(([path]) => path.startsWith('src/')).sort(([a], [b]) => a.localeCompare(b))), null, 1)}\n`)
  }
}
