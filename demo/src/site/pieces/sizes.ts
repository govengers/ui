/** "7.4 KB": enough to see what is large. */
export const kilobytes = (bytes: number): string => `${new Intl.NumberFormat('en', { maximumFractionDigits: bytes < 102400 ? 1 : 0 }).format(bytes / 1024)} KB`
/** "1 file", "12 files" */
export const many = (count: number, one: string, more = `${one}s`): string => `${count} ${count === 1 ? one : more}`
