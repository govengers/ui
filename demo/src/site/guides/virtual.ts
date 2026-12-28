// The shapes of the modules demo/plugins/guides.ts makes at build time.
export interface SizedFile { path: string; bytes: number }
export interface LookFiles {
  shared: SizedFile[]
  fonts: SizedFile
  faces: SizedFile[]
  families: { family: string; version: string; licence: string; source: string }[]
  preset: SizedFile
}
export interface TokenRow { names: string[]; /** HTML, one line. */ use: string }
export interface TokenGroup { title: string; /** HTML */ intro: string; rows: TokenRow[] }
export interface Guide {
  slug: string
  title: string
  line: string
  /** How many pieces it is about. */
  uses: number
}
export interface Chapter { id: string; title: string; html: string }
export interface GuidePage {
  slug: string
  title: string
  line: string
  /** Of its Markdown. */
  bytes: number
  /** What stands before the first chapter. */
  lead: string
  chapters: Chapter[]
  pieces: { name: string; to: string; line: string }[]
}
