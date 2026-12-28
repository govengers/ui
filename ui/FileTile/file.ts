// What a file is, by its name and type: its sign, the short word for its type, whether a field takes
// it, and where a long name may be cut. Shared by FileTile, FileUpload and Lightbox.
import { onScopeDispose, shallowReactive, watch } from 'vue'
import type { IconName } from '../Icon/icons'

export type FileKind = 'image' | 'video' | 'audio' | 'document' | 'sheet' | 'archive' | 'other'

const byExtension: Readonly<Record<string, FileKind>> = {
  ...of('image', 'png jpg jpeg gif webp avif svg heic heif bmp tif tiff'),
  ...of('video', 'mp4 mov webm mkv avi'),
  ...of('audio', 'mp3 wav m4a ogg flac'),
  ...of('document', 'pdf doc docx odt rtf txt md pages ppt pptx odp'),
  ...of('sheet', 'xls xlsx ods csv tsv numbers'),
  ...of('archive', 'zip tar gz tgz 7z rar'),
}
function of(kind: FileKind, extensions: string): Record<string, FileKind> {
  return Object.fromEntries(extensions.split(' ').map((extension) => [extension, kind]))
}

export const kindIcon: Readonly<Record<FileKind, IconName>> = {
  image: 'image', video: 'play', audio: 'headphones', document: 'file-text', sheet: 'file-spreadsheet', archive: 'file-archive', other: 'file',
}

/** "pdf" of "Lease.PDF"; empty without one. */
export function extensionOf(name: string): string {
  return /[^.]\.([a-z0-9]{1,8})$/i.exec(name)?.[1]?.toLowerCase() ?? ''
}

/** The name decides, the type only where the name says nothing: servers send "application/octet-stream" for a lot. */
export function kindOf(name: string, type = ''): FileKind {
  const known = byExtension[extensionOf(name)]
  if (known) return known
  const [main = '', sub = ''] = type.split('/')
  if (main === 'image' || main === 'video' || main === 'audio') return main
  if (/sheet|excel|csv/.test(sub)) return 'sheet'
  if (/zip|compressed|tar/.test(sub)) return 'archive'
  return main === 'text' || /pdf|word|document|presentation/.test(sub) ? 'document' : 'other'
}

/** Browsers draw these; a HEIC or TIFF picture has no preview. */
export const drawable = (type: string): boolean => /^image\/(png|jpeg|gif|webp|avif|svg\+xml|bmp)$/.test(type)

/**
 * Where a long name may be cut: before its last words, which hold what tells two files apart, the number, the
 * date, the version and the extension. Between two words where there is a gap, so that "2027-03-03.xlsx" does
 * not become another day. The second part is empty for a short name.
 */
export function splitName(name: string): [start: string, end: string] {
  if (name.length < 16) return [name, '']
  // A space separates more than an underscore, and that more than a dash; between two digits a dash belongs to the number.
  for (const gap of [/ $/, /_$/, /-$/]) {
    for (let keep = 8; keep <= 18; keep++) {
      const [start, end] = [name.slice(0, -keep), name.slice(-keep)]
      if (gap.test(start) && !(/\d-$/.test(start) && /^\d/.test(end))) return [start, end]
    }
  }
  return [name.slice(0, -12), name.slice(-12)]
}

/** What people call a type: "PDF", "JPG", "DWG". */
const spoken: Readonly<Record<string, string>> = {
  'image/jpeg': 'JPG', 'image/svg+xml': 'SVG', 'image/webp': 'WebP', 'text/plain': 'TXT', 'text/markdown': 'MD', 'application/zip': 'ZIP', 'application/json': 'JSON',
  'application/msword': 'DOC', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'DOCX',
  'application/vnd.ms-excel': 'XLS', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'XLSX',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'PPTX', 'video/quicktime': 'MOV', 'audio/mpeg': 'MP3',
}
/** The types of an `accept` list in words; a whole family is its word in `families` ("Pictures"). */
export function typeNames(accept: readonly string[], families: Readonly<Partial<Record<string, string>>> = {}): string[] {
  return [...new Set(accept.map((entry) => entry.trim()).filter(Boolean).map((entry) => {
    const [main = '', sub = ''] = entry.split('/')
    if (sub === '*') return families[main] ?? main
    return entry.startsWith('.') ? entry.slice(1).toUpperCase() : (spoken[entry] ?? sub.replace(/^(x-|vnd\.)/, '').toUpperCase())
  }))]
}

/** Whether an `accept` list takes the file, by the rule of the browser. No list takes everything; a file without a type is judged by its name. */
export function accepts(file: Pick<File, 'name' | 'type'>, accept: readonly string[]): boolean {
  if (accept.length === 0) return true
  const extension = extensionOf(file.name)
  return accept.some((raw) => {
    const entry = raw.trim().toLowerCase()
    if (entry === '*/*') return true
    if (entry.startsWith('.')) return entry === `.${extension}`
    if (file.type === '') return extension !== '' && (typeNames([entry])[0]?.toLowerCase() === extension || (entry.endsWith('/*') && byExtension[extension] === entry.slice(0, -2)) || (entry === 'image/jpeg' && extension === 'jpeg'))
    return entry.endsWith('/*') ? file.type.startsWith(entry.slice(0, -1)) : file.type === entry
  })
}

/**
 * The addresses of pictures that lie in the memory of this page, by key: for a file that was just picked.
 * One is let go when its file leaves the list, all of them with the component. `shown` names keys that keep
 * theirs without the file: it has gone up, and the server's own picture may come later. Undefined for what no browser draws.
 */
export function usePictures(files: () => readonly (readonly [key: string, file: File])[], shown: () => readonly string[] = () => []): (key: string) => string | undefined {
  const urls = shallowReactive(new Map<string, { file: File; url: string }>())
  const drop = (key: string): void => {
    URL.revokeObjectURL(urls.get(key)!.url)
    urls.delete(key)
  }
  watch([files, shown], ([now, kept]) => {
    const wanted = new Map(now)
    for (const [key, { file }] of [...urls]) if (wanted.has(key) ? wanted.get(key) !== file : !kept.includes(key)) drop(key)
    for (const [key, file] of wanted) if (!urls.has(key) && drawable(file.type)) urls.set(key, { file, url: URL.createObjectURL(file) })
  }, { immediate: true })
  onScopeDispose(() => { for (const key of [...urls.keys()]) drop(key) })
  return (key) => urls.get(key)?.url
}
