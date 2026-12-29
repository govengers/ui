// What a commentary is made of: written by the page while somebody speaks, read by the desk, where the
// words are written down and laid beside it. Every time is in ms since the commentary began, on one
// clock for the voice, the pointer and the pictures.

/** Something on the page that was pointed at, pressed or typed into: what it is called and where its code stands. Never a value. */
export interface Target {
  /** `data-page` of the page or the dialog it stands in. */
  page?: string
  /** The part around it, by its name: "Open invoices". */
  within?: string
  role: string
  name: string
  /** The words in it, where they are not its name. */
  text?: string
  /** `data-action`: the call it makes. */
  action?: string
  /** The `name` of a field. */
  field?: string
  /** The ways that lead there in the document, from the nearest thing with a name of its own. */
  path: string
  /** The pieces it is made of, the innermost first: "ui-button". */
  pieces?: string[]
  /** The files of its components, the innermost first. Only the dev server knows them. */
  sources?: string[]
  /** Left, top, width and height in the window, in px. */
  box: [number, number, number, number]
}

interface Spot { x: number; y: number }

export type Happened =
  /** Another page, or the same with another address. `frame`: in an application that is shown in the page. */
  | { kind: 'page'; at: number; address: string; page?: string; title: string; frame?: true }
  /** The pointer rested on it. */
  | { kind: 'over'; at: number; until: number; on: number } & Spot
  /** Pressed; with `keys` by the keyboard, a dead spot where it is nothing that answers. */
  | { kind: 'press'; at: number; on: number; by: 'pointer' | 'keys' | 'menu' } & Partial<Spot>
  /** Pointed at with Alt and a click: it was not pressed. */
  | { kind: 'point'; at: number; on: number } & Spot
  | { kind: 'drag'; at: number; until: number; on: number; to: number } & Spot
  /** Something was typed or chosen; not what. */
  | { kind: 'type'; at: number; until: number; on: number }
  | { kind: 'key'; at: number; keys: string }
  | { kind: 'select'; at: number; text: string; on: number }
  /** How far down it is now, 0 to 1. */
  | { kind: 'scroll'; at: number; until: number; on?: number; to: number }
  | { kind: 'size'; at: number; width: number; height: number }
  /** An attribute of <html> changed: another theme, another look. */
  | { kind: 'look'; at: number; name: string; value: string }
  /** "This is important": what the pointer was on. */
  | { kind: 'mark'; at: number; on?: number } & Partial<Spot>
  | { kind: 'problem'; at: number; text: string }
  | { kind: 'picture'; at: number; file: string; why: 'press' | 'point' | 'mark' | 'page' | 'rest' | 'start' }

/** A stretch of speech without a break: a pause or a page that was loaded anew ends it. */
export interface Part { file: string; from: number; until: number; type: string }

export interface Head {
  version: 1
  /** Also the name of its folder: "2026-12-29-14-32-07". */
  id: string
  /** ISO. */
  startedAt: string
  /** When the page wrote it last, in ms since 1970: a commentary nobody ended is found by it. */
  seen: number
  /** The application and its build. */
  app: string
  build?: string
  browser: string
  /** Of the interface; the speech may be in another one. */
  language: string
  /** It went to the desk or into a file: it can go. */
  handed?: true
}

/** `recording.json`: all but the voice and the pictures. */
export interface Recording extends Omit<Head, 'seen' | 'handed'> {
  /** How long, the breaks included. */
  length: number
  parts: Part[]
  targets: Target[]
  events: Happened[]
  /** The way of the pointer: [at, x, y], twenty a second at most. */
  pointer: [number, number, number][]
}

/** A commentary as one file, where no desk takes it: the files in it as base64. */
export interface Parcel { commentary: 1; id: string; files: { name: string; data: string }[] }
