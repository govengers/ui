// The shapes of the modules demo/plugins/guides.ts makes at build time.
export interface SizedFile { path: string; bytes: number }
export interface LookFiles {
  shared: SizedFile[]
  fonts: SizedFile
  faces: SizedFile[]
  families: { family: string; version: string; licence: string; source: string }[]
  preset: SizedFile
}
export interface TokenRow { names: string[]; /** Markdown, one line. */ use: string }
export interface TokenGroup { title: string; intro: string; rows: TokenRow[] }
export interface Guide {
  slug: string
  title: string
  line: string
  /** The pieces it is about. */
  uses: string[]
  chapters: string[]
  rules: number
}
