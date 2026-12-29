// The list FileUpload shows: the uploads of this page the server's list does not show yet, then the
// server's rows; and the steps of one upload. Free of the view, so both are tested without a browser.

/** A row of the list of files: what the list needs of it. */
export interface UploadRow {
  id: string
  name: string
  size: number
  /** 'ready' (or none) is the normal case and is not mentioned; any other word is said, by `statusLabels`. */
  status?: string | undefined
  type?: string | undefined
  createdAt?: string | undefined
  /** Where it opens or downloads. */
  url?: string | null | undefined
  /** A small picture of it. */
  thumbnail?: string | null | undefined
}

/** One file this page sends. */
export interface Upload {
  key: number
  name: string
  size: number
  type: string
  /** `waiting`: for its turn, or for the connection. `refused`: never sent, the field does not take it. */
  state: 'waiting' | 'sending' | 'done' | 'failed' | 'refused'
  /** Bytes sent (Client.upload's onProgress), of `total`, which counts the envelope too. Undefined while the platform cannot tell. */
  sent: number | undefined
  total: number | undefined
  /** The ids the list held when the upload started: a row not among them may be this upload's. */
  before: ReadonlySet<string>
  /** The same at the first try. An answer with one of these is a file that was there before: the server knew it by its bytes. */
  earlier?: ReadonlySet<string> | undefined
  /** Nobody knew then what the list held: whatever it is answered with may have been there. */
  unsure?: boolean | undefined
  /** The id of the answer, once there is one. */
  id: string | undefined
  /** Why it is not there, in a sentence. */
  error: string | undefined
  /** The picked file, held only while a retry is possible: let go once it is in or refused. */
  file: File | undefined
  /** False when the server refused the file with field errors: sending it again cannot succeed. */
  retryable: boolean
  /** The connection was gone: it goes on by itself when that is back. */
  offline: boolean
  /** The row a single-file upload replaces once it succeeds. */
  replaces: Entry | undefined
  /** Where it goes, as it was when the file was picked: one that waits for its turn does not follow the page to another record. */
  params?: object | undefined
  /** The list of the server has shown it: once it is no longer there, somebody took it away. */
  listed?: boolean | undefined
  /** Sent with every try, so a file whose answer was lost is not stored twice. */
  idempotencyKey: string
  /** Stops the running try. */
  stop: AbortController | undefined
}

export interface Entry {
  key: string
  name: string
  size: number
  type: string
  /** `waiting`, `sending`, `failed`, `refused`, `ready`, or the server's own word. */
  status: string
  /** 0 to 1; undefined while sending is a bar that knows no share. */
  progress: number | undefined
  error: string | undefined
  id: string | undefined
  /** The page's own upload behind the entry, which remove() drops. */
  upload: Upload | undefined
  /** The `key` of the upload it came with in this visit, also once it shows the server's row; undefined for one that was there before. */
  own: number | undefined
  /** It was there before this visit, also when it was picked again and the server answered with the one it had: it does not go without a question. */
  earlier: boolean
  /** The server's row, once it is there. */
  row: UploadRow | undefined
}

/** Refused ones and failed ones are no files of the field: they take no slot. */
export const isFile = (entry: Entry): boolean => entry.status !== 'failed' && entry.status !== 'refused'
export const onItsWay = (upload: Upload): boolean => upload.state === 'waiting' || upload.state === 'sending'

export function share(upload: Upload): number | undefined {
  return upload.sent === undefined || !upload.total ? undefined : Math.min(1, upload.sent / upload.total)
}

/**
 * The entry a new pick replaces: with `maxFiles` 1, the one finished file in the list. None while it is
 * still on its way, and none when the list holds more than one file, so a list that is not this field's
 * alone is never emptied.
 */
export function replaceable(entries: readonly Entry[], maxFiles: number | undefined): Entry | undefined {
  const kept = entries.filter(isFile)
  return maxFiles === 1 && kept.length === 1 && kept[0]?.status !== 'sending' && kept[0]?.status !== 'waiting' ? kept[0] : undefined
}

/** How many more files fit; the row a pick replaces gives its slot back. */
export function room(entries: readonly Entry[], maxFiles: number | undefined, replacing: Entry | undefined): number {
  if (maxFiles === undefined) return Infinity
  return maxFiles - entries.filter(isFile).length + (replacing === undefined ? 0 : 1)
}

/** Sends an upload (again) from byte 0; `listed` are the rows already there, which never hide behind it. */
export function start(upload: Upload, listed: Iterable<string>): AbortSignal {
  upload.state = 'sending'
  upload.sent = undefined
  upload.error = undefined
  upload.offline = false
  upload.before = new Set(listed)
  upload.earlier ??= upload.before
  upload.stop = new AbortController()
  return upload.stop.signal
}

/** The server took the file: done under the answer's id. The bytes and the replaced row are let go. */
export function succeed(upload: Upload, response: unknown): void {
  const id = (response as { id?: unknown } | null)?.id
  upload.state = 'done'
  upload.id = typeof id === 'string' || typeof id === 'number' ? String(id) : undefined
  upload.file = undefined
  upload.replaces = undefined
  upload.stop = undefined
}

/**
 * The upload failed. A refusal with field errors cannot be retried into acceptance, so its bytes go;
 * anything else (no answer, a server error) keeps them for Retry. `why` makes the sentence.
 */
export function fail(upload: Upload, failure: unknown, why: (failure: unknown, field: string | undefined) => string, offline = false): void {
  const fields = (failure as { fields?: Record<string, string> } | null)?.fields
  const field = fields && Object.values(fields)[0]
  upload.error = why(failure, field)
  upload.state = 'failed'
  upload.stop = undefined
  upload.retryable = field === undefined && upload.file !== undefined
  upload.offline = offline && upload.retryable
  if (!upload.retryable) upload.file = undefined
}

/** The files of this visit as one, for the line above them. The share counts bytes, because three files of ten may be most of it, and not those that failed. */
export interface Sum { files: number; there: number; failed: number; refused: number; left: number; share: number | undefined }
export function sum(uploads: readonly Upload[]): Sum {
  const files = uploads.filter(({ state }) => state !== 'refused')
  const failed = files.filter(({ state }) => state === 'failed').length
  const moving = files.filter(({ state }) => state !== 'failed')
  const sentOf = (upload: Upload): number => (upload.state === 'done' ? 1 : (share(upload) ?? 0)) * upload.size
  const size = moving.reduce((all, { size }) => all + size, 0)
  const sent = moving.reduce((all, upload) => all + sentOf(upload), 0)
  const known = moving.every((upload) => upload.state !== 'sending' || share(upload) !== undefined)
  return { files: files.length, there: files.filter(({ state }) => state === 'done').length, failed, refused: uploads.length - files.length, left: size - sent, share: known && size > 0 ? sent / size : undefined }
}

/**
 * Merges the page's uploads with the server's rows (none without a list). The page's uploads come first,
 * the newest pick on top, each in its place for the life of the piece: an answered one shows the server's
 * row of its id there, under the upload's key, so its element never moves (a moved element loses focus)
 * and no push shifts it under the pointer. The other rows follow in the server's order, which a reload
 * applies to all. The server pushes an upload's row before its answer arrives, so until the answer a new
 * row of a sending file's name and size is hidden behind the upload. A failed upload has no row and
 * always shows.
 */
export function entriesOf(uploads: readonly Upload[], rows: readonly UploadRow[] | undefined): Entry[] {
  const byId = new Map((rows ?? []).map((row) => [row.id, row] as const))
  const answered = new Set(uploads.map((upload) => upload.id))
  const sending = uploads.filter((upload) => upload.state === 'sending')
  const behind = (row: UploadRow): boolean => sending.some((upload) => !upload.before.has(row.id) && row.name === upload.name && row.size === upload.size)
  const shown = (row: UploadRow, own?: number, earlier = true): Entry => ({
    key: own === undefined ? `row-${row.id}` : `upload-${own}`, name: row.name, size: row.size, type: row.type ?? '', status: row.status ?? 'ready', progress: undefined, error: undefined, id: row.id, upload: undefined, own, earlier, row,
  })
  const isEarlier = ({ id, earlier, unsure }: Upload): boolean => id !== undefined && (unsure || (earlier?.has(id) ?? false))
  const placed = new Set<string>()
  const own = uploads.flatMap((upload): Entry[] => {
    const row = upload.id === undefined ? undefined : byId.get(upload.id)
    if (row === undefined) {
      return [{
        key: `upload-${upload.key}`, name: upload.name, size: upload.size, type: upload.type, status: upload.state === 'done' ? 'ready' : upload.state,
        progress: upload.state === 'sending' ? share(upload) : undefined, error: upload.error, id: upload.id, upload, own: upload.key, earlier: isEarlier(upload), row: undefined,
      }]
    }
    // Two uploads the server answered with one id (it deduplicated the file): one row, the newer place.
    if (placed.has(row.id)) return []
    placed.add(row.id)
    return [shown(row, upload.key, isEarlier(upload))]
  })
  return [...own, ...(rows ?? []).filter((row) => !answered.has(row.id) && !behind(row)).map((row) => shown(row))]
}
