// A world: everything the fake engine needs to stand in for one application's server. Tables with
// their seeded rows, what a filter, a sort and the search may do with each field, reads that
// compute, calls that change, uploads. worldOf<Tables, Shown>() gives the typed helpers;
// define() checks the whole and derives the descriptors the pieces take as props (`live.orders`,
// `calls.shipOrder`), in the shape livewire's generator writes them. engine.ts runs a world.

import * as runtime from '../api/runtime'
import type { Clock } from './clock'
import type { FieldMeta, FieldType, Row } from './query'
import type { Body, Rules } from './rules'

/** A table's rows by name: `interface Tables { orders: OrderRow[] }`. */
export type TablesOf<Tables> = { [Name in keyof Tables]: Row[] }
type RowOf<Tables, Name extends keyof Tables> = Tables[Name] extends (infer Stored extends Row)[] ? Stored : never
/** What a read shows of a table's rows: the stored row, or the richer one named in `Shown`. */
export type ShownOf<Tables, Shown, Name extends keyof Tables> = Name extends keyof Shown ? Extract<Shown[Name], Row> : RowOf<Tables, Name>

type Name<Tables> = keyof Tables & string
/** Parameters travel as text, so a handler's are strings; an absent one is undefined. */
type Texts<Parameters> = { [Key in keyof Parameters]: string | undefined }
/** A read may also take a list's filter: it is for `matching` alone, which reads the text it came as. */
type Asked<Parameters> = { [Key in keyof Parameters]: Key extends 'filter' ? Parameters[Key] : string | undefined }

/** A field in short: its type, or the type with what differs from the default (filter and sort on, search off). */
export type FieldGiven = FieldType | { type: FieldType; enum?: readonly string[]; filter?: boolean; sort?: boolean; search?: boolean }

export interface Store<Tables> {
  /** The rows as they are now; change them only through the functions below. */
  readonly tables: Readonly<Tables>
  insert<Table extends Name<Tables>>(table: Table, row: RowOf<Tables, Table>): RowOf<Tables, Table>
  update<Table extends Name<Tables>>(table: Table, id: string, patch: Partial<RowOf<Tables, Table>>): RowOf<Tables, Table> | undefined
  remove(table: Name<Tables>, id: string): boolean
}

/** What a handler works with. */
export interface Context<Tables, Shown = unknown> extends Store<Tables> {
  /** The stored row; 404 when there is none. */
  get<Table extends Name<Tables>>(table: Table, id: string | undefined): RowOf<Tables, Table>
  /** Every row of a table as the reads show it, joins and sums included. */
  rows<Table extends Name<Tables>>(table: Table): ShownOf<Tables, Shown, Table>[]
  /** The rows under the filter a read was given (`filter` or `filterId`), of every page. */
  matching<Table extends Name<Tables>>(table: Table, parameters: { filter?: Filter<ShownOf<Tables, Shown, Table>> | string | undefined; filterId?: string | undefined }): ShownOf<Tables, Shown, Table>[]
  /** One row as the reads show it; 404 when there is none. */
  shown<Table extends Name<Tables>>(table: Table, id: string | undefined): ShownOf<Tables, Shown, Table>
  /** The id of the signed-in person. */
  readonly user: string
  readonly clock: Clock
  /** This moment as text. */
  now(): string
  /** A new id: UUID v7. */
  id(): string
  /** The next number in [0, 1) of the world's own seeded sequence. */
  random(): number
  /**
   * What follows later on the world's clock: a colleague answers, a job takes its next step. Undo
   * of the call that planned it, and a reset, take it back when it has not happened yet.
   */
  after(milliseconds: number, run: () => void): void
  /** How long an answer takes in ms, for steps in multiples of it. */
  readonly latency: number
}

export interface TableDefinition<Tables, Shown, Table extends Name<Tables>> {
  fields: { [Field in keyof ShownOf<Tables, Shown, Table> & string]?: FieldGiven }
  /** The order without a sort parameter: `['-createdAt']`. */
  sort: readonly string[]
  /** Pages by cursor instead of by number (D38). */
  cursor?: boolean
  /** The most rows one page may hold (100 without it). */
  maximum?: number
  /** Computes what a read shows of a row, from the tables as they are at that moment: a name behind an id, a sum over another table. Called once per read. */
  show?: (context: Context<Tables, Shown>) => (row: RowOf<Tables, Table>) => ShownOf<Tables, Shown, Table>
  /** Whose row it is, where a table holds something of everybody: to all others it is not there. */
  own?: (context: Context<Tables, Shown>) => (row: RowOf<Tables, Table>) => boolean
  /** Takes out of a list's items what only the item read carries. */
  item?: (row: ShownOf<Tables, Shown, Table>) => object
  /** The fields `<table>.facets` counts, each under the filter without its own selection (D31). */
  facets?: readonly (keyof ShownOf<Tables, Shown, Table> & string)[]
  /** Who else is on a record, for `<table>.presence`; without it the table has none (D37). */
  presence?: (context: Context<Tables, Shown>, id: string) => { id: string; display: string }[]
}

type ReadHandler<Tables, Shown> = (context: Context<Tables, Shown>, parameters: never) => unknown

export interface CallDefinition<Tables, Shown, Given extends Rules, Parameters, Result> {
  /** The body, field by field; a call without one takes none. */
  body?: Given
  /** The table whose live lists show the answer at once (`upserts`) or lose the row (`removes`) (D36). */
  upserts?: Name<Tables>
  removes?: Name<Tables>
  /** The caller may choose the new row's id (D18). */
  clientID?: true
  /** What it does. The answer is an object, or nothing; refuse with `throw new Refusal('conflict')`. */
  run(context: Context<Tables, Shown>, parameters: Parameters, body: NoInfer<Body<Given>>): Result
}

export interface UploadDefinition<Tables, Shown, Parameters, Result> {
  contentTypes: readonly string[]
  /** Bytes; 10 MiB without it. */
  maximum?: number
  /** Stores the file once it has arrived; `url` shows it. */
  run(context: Context<Tables, Shown>, parameters: Parameters, file: { name: string; size: number; type: string; url: string }): Result
}

/** An async handler does not compile: its step is over before it has changed a row. What comes later goes through `context.after`. */
type AtOnce<Result> = Result extends PromiseLike<unknown> ? { run: () => never } : unknown

/** What a call that changed rows adds to its answer: hand it to `calls.undo` to take the change back. */
export interface Undo {
  undo: string
}

type AnyCall<Tables, Shown> = CallDefinition<Tables, Shown, any, any, any>
type AnyUpload<Tables, Shown> = UploadDefinition<Tables, Shown, any, any>

export interface WorldDefinition<Tables, Shown> {
  name: string
  /** The rows at the start, the same ones every time; `now` is the clock's moment. */
  seed(start: { now: number; random: () => number }): Tables
  /** The tables an empty workspace keeps (people, settings): `show('empty')` clears the others. */
  keep?: readonly Name<Tables>[]
  /** Who is signed in at the start: a table of people with a `name`, and the id. */
  user?: { table: Name<Tables>; id: string }
  /** The tables a list read serves, `live.<name>`; one that is not named here stays internal. */
  tables: { [Table in Name<Tables>]?: TableDefinition<Tables, Shown, Table> }
  /** Runs at the start and after every reset: plan what happens by itself with `context.after`. */
  start?: (context: Context<Tables, Shown>) => void
  /** One random, plausible change by somebody else, for `engine.store.tick()`. */
  tick?: (context: Context<Tables, Shown>) => void
}

/** The descriptors of one world, by name. The keys are what a socket frame and `data-action` say. */
export interface Descriptors {
  live: Record<string, runtime.LiveTarget<any, any>>
  calls: Record<string, runtime.MutationTarget<any, any, any>>
  uploads: Record<string, runtime.UploadTarget<any, any, any>>
  downloads: Record<string, runtime.ExportTarget<any>>
}

export interface World<Tables = any, Shown = any, Api extends Descriptors = Descriptors> extends WorldDefinition<Tables, Shown>, Descriptors {
  live: Api['live']
  calls: Api['calls']
  uploads: Api['uploads']
  downloads: Api['downloads']
  /** Each served table's fields in full, as the generated filters declare them. */
  fields: Record<string, readonly FieldMeta[]>
  handlers: {
    reads: Record<string, ReadHandler<Tables, Shown>>
    calls: Record<string, AnyCall<Tables, Shown>>
    uploads: Record<string, AnyUpload<Tables, Shown>>
  }
}

/** A condition on one of a table's fields. */
export type Condition<Field extends string> = { field: Field; op: string; value: unknown }
export type Filter<Shown> = runtime.SearchableFilterDocument<Condition<keyof Shown & string>>
type Query<Shown> = runtime.ListQuery<Filter<Shown>, runtime.SortTerm<keyof Shown & string>>

type TableReads<Tables, Shown, Table extends string> = Table extends Name<Tables> ? {
  [Key in Table]: runtime.LiveTarget<Query<ShownOf<Tables, Shown, Table>>, runtime.ListResponse<ShownOf<Tables, Shown, Table>>>
} & { [Key in `${Table}.item`]: runtime.LiveTarget<{ id: string }, ShownOf<Tables, Shown, Table>> }
  & { [Key in `${Table}.distinct`]: runtime.LiveTarget<{ field: keyof ShownOf<Tables, Shown, Table> & string; filter?: Filter<ShownOf<Tables, Shown, Table>>; filterId?: string }, runtime.DistinctValue[]> }
  & { [Key in `${Table}.facets`]: runtime.LiveTarget<{ filter?: Filter<ShownOf<Tables, Shown, Table>>; filterId?: string }, Record<string, runtime.DistinctValue[]>> }
  & { [Key in `${Table}.presence`]: runtime.LiveTarget<{ key: string }, runtime.ListResponse<runtime.PresenceItem>> }
  : never
type Joined<Union> = (Union extends unknown ? (given: Union) => void : never) extends (given: infer All) => void ? All : never

type ParametersOf<Handler> = Handler extends (context: any, parameters: infer Parameters, ...rest: any[]) => unknown ? (unknown extends Parameters ? runtime.NoParameters : Parameters) : runtime.NoParameters
type LiveOf<Tables, Shown, Served, Reads> = Joined<{ [Table in keyof Served & string]: TableReads<Tables, Shown, Table> }[keyof Served & string]>
  & { [Key in keyof Reads]: Reads[Key] extends (...given: any[]) => infer Data ? runtime.LiveTarget<ParametersOf<Reads[Key]>, Data> : never }
type CallsOf<Calls> = {
  [Key in keyof Calls]: Calls[Key] extends CallDefinition<any, any, infer Given, infer Parameters, infer Result>
    ? runtime.MutationTarget<unknown extends Parameters ? runtime.NoParameters : Parameters, string extends keyof Given ? undefined : Body<Given>, (Result extends object ? Result : object) & Undo>
    : never
} & { undo: runtime.MutationTarget<runtime.NoParameters, Undo, Undo> }
type UploadsOf<Uploads> = {
  [Key in keyof Uploads]: Uploads[Key] extends UploadDefinition<any, any, infer Parameters, infer Result> ? runtime.UploadTarget<unknown extends Parameters ? runtime.NoParameters : Parameters, Result & Undo, string> : never
}

const typeDefaults: Partial<Record<FieldType, { sort: boolean }>> = { stringArray: { sort: false }, text: { sort: false } }

/** The full declaration of a table's fields; `id` is always there. */
export function fieldsOf(given: Record<string, FieldGiven | undefined>): FieldMeta[] {
  return Object.entries({ id: 'string' as const, ...given }).flatMap(([name, field]) => {
    if (field === undefined) return []
    const options = typeof field === 'string' ? { type: field } : field
    return [{ filter: true, sort: true, search: false, ...typeDefaults[options.type], name, ...options }]
  })
}

/** The helpers for one set of tables. `Shown` names the tables whose reads show more than the stored row. */
export function worldOf<Tables extends TablesOf<Tables>, Shown extends { [Table in keyof Shown]: Row } = Record<never, never>>() {
  return {
    /** A read that computes: `live.<name>` is an object read, run again after every change. */
    read: <Data, Parameters extends Asked<Parameters> = runtime.NoParameters>(handler: (context: Context<Tables, Shown>, parameters: Parameters) => Data): ((context: Context<Tables, Shown>, parameters: NoInfer<Parameters>) => NoInfer<Data>) => handler,
    /** A call with its body's rules; the handler's body is typed by them. */
    call: <Given extends Rules, Parameters extends Texts<Parameters>, Result extends object | void>(definition: CallDefinition<Tables, Shown, Given, Parameters, Result> & AtOnce<Result>) => definition as CallDefinition<Tables, Shown, Given, Parameters, Result>,
    upload: <Parameters extends Texts<Parameters>, Result extends object>(definition: UploadDefinition<Tables, Shown, Parameters, Result> & AtOnce<Result>) => definition as UploadDefinition<Tables, Shown, Parameters, Result>,
    /** Checks the parts against each other and derives `live`, `calls`, `uploads` and `downloads`. */
    define: <
      Served extends WorldDefinition<Tables, Shown>['tables'],
      Reads extends Record<string, ReadHandler<Tables, Shown>> = Record<never, never>,
      Calls extends Record<string, AnyCall<Tables, Shown>> = Record<never, never>,
      Uploads extends Record<string, AnyUpload<Tables, Shown>> = Record<never, never>,
    >(
      definition: Omit<WorldDefinition<Tables, Shown>, 'tables'> & { tables: Served; reads?: Reads; calls?: Calls; uploads?: Uploads; api?: Partial<Descriptors> },
    ): World<Tables, Shown, { live: LiveOf<Tables, Shown, Served, Reads>; calls: CallsOf<Calls>; uploads: UploadsOf<Uploads>; downloads: { [Table in keyof Served & string]: runtime.ExportTarget<Omit<Query<ShownOf<Tables, Shown, Table & Name<Tables>>>, 'limit' | 'offset' | 'after'> & { format?: 'csv' }> } }> => {
      const { reads = {}, calls = {}, uploads = {}, api = {}, ...rest } = definition
      const tables = definition.tables as Record<string, TableDefinition<any, any, any>>
      return {
        ...rest,
        fields: Object.fromEntries(Object.entries(tables).map(([name, table]) => [name, fieldsOf(table.fields)])),
        handlers: { reads, calls, uploads },
        live: { ...liveOf(tables, Object.keys(reads)), ...api.live },
        calls: { ...callsOf(calls), ...api.calls },
        uploads: { ...uploadsOf(uploads), ...api.uploads },
        downloads: { ...Object.fromEntries(Object.keys(tables).map((name) => [name, runtime.exportTarget({ target: name, path: `/${name}/export` })])), ...api.downloads },
      } as never
    },
  }
}

function liveOf(tables: Record<string, TableDefinition<any, any, any>>, reads: readonly string[]): Descriptors['live'] {
  const live: Descriptors['live'] = {}
  const add = (target: string, path: string, list: boolean, pathParameters: string[] = []): void => {
    live[target] = runtime.liveRead({ target, path, list, pathParameters })
  }
  for (const [name, table] of Object.entries(tables)) {
    add(name, `/${name}`, true)
    add(`${name}.item`, `/${name}/{id}`, false, ['id'])
    add(`${name}.distinct`, `/${name}/distinct`, false)
    if (table.facets !== undefined) add(`${name}.facets`, `/${name}/facets`, false)
    if (table.presence !== undefined) add(`${name}.presence`, `/${name}/presence`, true)
  }
  for (const name of reads) add(name, `/reads/${name}`, false)
  return live
}

function callsOf(calls: Record<string, AnyCall<any, any>>): Descriptors['calls'] {
  const descriptor = (name: string, body: boolean, call: Partial<AnyCall<any, any>> = {}): runtime.MutationTarget<any, any, any> => {
    const effect = call.upserts !== undefined ? { kind: 'upserts' as const, target: call.upserts } : call.removes !== undefined ? { kind: 'removes' as const, target: call.removes } : undefined
    return runtime.mutation({ name, method: 'POST', path: `/calls/${name}`, pathParameters: [], body, content: true, ...(effect ? { effect } : {}), ...(call.clientID ? { clientID: 7 as const } : {}) })
  }
  return { ...Object.fromEntries(Object.entries(calls).map(([name, call]) => [name, descriptor(name, call.body !== undefined, call)])), undo: descriptor('undo', true) }
}

function uploadsOf(uploads: Record<string, AnyUpload<any, any>>): Descriptors['uploads'] {
  return Object.fromEntries(Object.entries(uploads).map(([name, { contentTypes }]) => [name, runtime.upload({ name, path: `/uploads/${name}`, pathParameters: [], contentTypes })]))
}
