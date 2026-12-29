/** A command that cannot be done, and why: the reason is a key of the messages (`erp.refused.<reason>`), the data fills its sentence. A number called day or until is a working day and becomes a date on the way out. */
export class Refused extends Error {
  readonly reason: string
  readonly data: Record<string, string | number>
  constructor(reason: string, data: Record<string, string | number> = {}) {
    super(reason)
    this.reason = reason
    this.data = data
  }
}
