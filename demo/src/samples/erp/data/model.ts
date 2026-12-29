// What the works office of Tarnholt Workbenches knows, as types. Days are working days counted from
// today (0 is today, -1 the working day before): only rules/calendar.ts knows dates. What a view
// shows on top of a row (when an order ships, what is free) is worked out in rules/ and never stored.

export type Op = 'saw' | 'weld' | 'coat' | 'assemble' | 'pack'
export const ops: readonly Op[] = ['saw', 'weld', 'coat', 'assemble', 'pack']

/** A work centre. Its hours a day are eight per station. */
export interface Centre { op: Op; name: string; hours: number }

export type Unit = 'pcs' | 'm' | 'kg'
export type Language = 'en' | 'de'
/** A text of the data in both. */
export type Texts = Record<Language, string>

/** A bought item, or a finished one (no supplier). `lead` in working days, `perBin` is what one place holds. */
export interface Item {
  id: string; name: string; unit: Unit; cost: number; price?: number; safety: number; perBin: number
  supplier?: string; lead?: number; moq?: number; multiple?: number
  /** Who else sells it, dearer and faster. */
  second?: { supplier: string; price: number; lead: number; quantity: number }
}

/** Deliveries of the last twelve months, how many of them were late, and by how many working days each of the last twelve was, oldest first. */
export interface Supplier { id: string; name: string; city: string; contact: string; deliveries: number; lateDeliveries: number; late: number[]; freeFreight: number; freight: number }
export interface Customer { id: string; name: string; contact: string; phone: string; deliverTo: string; city: string; terms: number }

/** Parts per piece and the operation that needs them. The frame is made within the order, it is no item of its own. */
export interface BomLine { part: string; per: number; op: Op }

export type Warehouse = 'hall2' | 'dockside'
/** A place that holds something; its id is the place. An empty place has no row. */
export interface Bin { id: string; warehouse: Warehouse; item: string; quantity: number; capacity: number; state: 'free' | 'inspection'; /** One, or several laid together: "PO-3288, V6-1118". */ lot: string; since: number }
export interface Inspection { id: string; bin: string; measured: number; lower: number; upper: number; measuredAt: string }

export interface ProductionOrder {
  id: string; item: string; quantity: number
  /** The sales order it is for; without one it is for stock. */
  order?: string | undefined
  day: Record<Op, number>
  /** Good pieces reported per operation. */
  made: Record<Op, number>
  released: boolean
  /** The operation somebody is at, or has paused. */
  running?: { op: Op; since: string; paused?: { at: string; reason: string } | undefined; /** Ms it has stood still so far, pauses that are over. */ rested?: number } | undefined
}

export interface SalesLine { item: string; quantity: number; price: number; made?: string; /** Where this line has a date of its own (two deliveries). */ promised?: number; /** It has left with the first of them. */ gone?: true }
export type SalesStatus = 'draft' | 'confirmed' | 'shipped' | 'cancelled'
export interface SalesOrder { id: string; customer: string; /** The number of the order at the customer's, which he names on the phone. */ reference?: string; status: SalesStatus; promised: number | null; wanted: number | null; by: string; lines: SalesLine[] }

export interface PurchaseLine { item: string; quantity: number; price: number; due: number; /** The day it was due before the supplier moved it. */ was?: number; received?: number }
/** What stands on an order beside its parts: freight, or a service, which has a name. */
export interface Charge { kind: 'freight' | 'express' | 'service'; text?: Texts; amount: number }
export type PurchaseStatus = 'approval' | 'ordered' | 'arrived' | 'received' | 'returned'
export interface PurchaseOrder {
  id: string; supplier: string; status: PurchaseStatus; by: string; lines: PurchaseLine[]; charges: Charge[]
  note?: Texts
  /** Where the truck stands and since when, or the time it is announced for. */
  dock?: number | undefined; arrivedAt?: string | undefined; announced?: [string, string] | undefined
  /** What the supplier offers when asked to be faster: part of it on another truck. */
  express?: { item: string; quantity: number; due: number; freight: number } | undefined
  returned?: string
  /** Until when it has to be decided for a reason of its own: a price that rises, a contract. */
  decide?: { day: number; why: 'price' | 'contract' }
}
/** What was wrong with a delivery, seen by the camera of whoever counted it. */
export interface Photo { id: string; order: string; name: string; size: number; type: string; url: string | null; createdAt: string }
export interface Transfer { id: string; item: string; quantity: number; due: number; from: string; to: string; done: boolean }

/** Who did what when. `records` are the ids it is shown at, `data` fills the sentence of its `kind` (messages `erp.history`). */
export interface Entry { id: string; at: string; by: string; kind: string; records: string[]; data: Record<string, string | number> }
export interface Person { id: string; name: string; role: string; /** In which the news reach them; English without it. */ language?: Language }
export type NoticeKind = 'supplierMoved' | 'asked' | 'measured' | 'packing' | 'comes' | 'stays' | 'offers'
/** What happened and the facts of it; the sentence is made for whoever reads it (world/notices.ts, messages `erp.notice`). */
export interface Notice {
  id: string; what: NoticeKind; about: Record<string, string | number>; route: string | null; createdAt: string; readAt: string | null
  kind: 'delivery' | 'approval' | 'inspection' | 'production'
  /** Who did it, a person's id. */
  by: string | null
  /** The purchase order that waits for a yes. */
  order: string | null
}

/** What the plan is worked out from; the tables of the world carry it under the same names. */
export interface State { bins: Bin[]; production: ProductionOrder[]; sales: SalesOrder[]; purchases: PurchaseOrder[]; transfers: Transfer[]; inspections: Inspection[] }
export interface Tables extends State { items: Item[]; suppliers: Supplier[]; customers: Customer[]; history: Entry[]; people: Person[]; notices: Notice[]; photos: Photo[] }
