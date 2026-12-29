// Which folders stand open in the tree: it is the same tree in the pane, in the sheet of a phone, and
// when somebody comes back from another view.
import { ref } from 'vue'

export const opened = ref<string[]>(['contracts', 'finance', 'invoices'])
