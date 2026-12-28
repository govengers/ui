// What pages read (`live`) and call (`calls`, `uploads`, `downloads`), with the types of the
// records. Until there is a server all of it comes from src/mock/data.ts, in the browser. A
// govengers/livewire server writes this file itself, with the same names; then src/mock and
// src/api/pair.ts go, and no page changes.
export { calls, downloads, live, uploads } from '../mock/data'
export type * from '../mock/data'
