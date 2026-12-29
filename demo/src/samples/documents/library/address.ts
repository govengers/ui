// A folder is its own page (/library/invoices-2026), and what else is set stands in the query: `item` is
// the document beside the list, `view` how the documents are shown. Search, order, page, filters and dates
// are written there by SearchTable, FacetFilter and RangePicker.
import type { LocationQuery, RouteLocationRaw } from 'vue-router'
import type { Id } from '../model/types'

/** No folder of the filing plan, but the tree shows it below them. */
export const trashId = 'trash'
/** null: everything that is filed. The way documents are shown goes along to another folder, what narrows a list does not. */
export const folderPlace = (id: Id | null, query: LocationQuery = {}, item?: Id): RouteLocationRaw => ({
  name: 'library', params: { folder: id ?? '' }, query: { ...(query['view'] === undefined ? {} : { view: query['view'] }), ...(item === undefined ? {} : { item }) },
})
