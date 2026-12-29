// What pages read (`live`) and call (`calls`, `uploads`, `downloads`). Until there is a server all of it
// comes from src/mock/data.ts, in the browser. A govengers/livewire server writes this file itself, with
// types.ts and filters.ts beside it, under the same names; then src/mock and src/api/pair.ts go.
export { calls, downloads, live, uploads } from '../mock/data'
export type * from '../mock/data'
