// The size of a document's page: A4, or 80 mm of a till's roll.
import type { PageInfo } from '../../../../../../ui/blocks/PageViewer/pages'
import type { Document } from '../../state/documents'

export const pageOf = (document: Document): PageInfo => (document.kind === 'receipt' ? { width: 302, height: 472 } : {})
