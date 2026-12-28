// Which chapter of which guide shows something that runs, and whether it stands before the words or
// in place of the table that says the same.
import { defineAsyncComponent, h, type Component } from 'vue'

export interface Figure {
  view: Component
  /** The chapter's first table goes: the figure says it better. */
  instead?: true
  /** The piece whose first example it is. */
  piece?: string
}

const lazy = (load: () => Promise<{ default: Component }>, props: Record<string, unknown> = {}): Component => {
  const view = defineAsyncComponent(load)
  return () => h(view, props)
}
const view = (path: string, title: string): Component => lazy(() => import('./View.vue'), { path, title })
const piece = (path: string): Figure => ({ view: lazy(() => import('./Piece.vue'), { path }), piece: path })

export const figures: Record<string, Figure> = {
  'choosing-a-look/the-looks': { view: lazy(() => import('./LooksWall.vue')), instead: true },
  'choosing-a-look/sign-in-with-a-panel': { view: view('/login', 'The sign-in of the application') },
  'showing-a-change/which-change-moves': { view: lazy(() => import('./Moves.vue')) },
  'showing-figures/which-piece': { view: lazy(() => import('./Questions.vue')), instead: true },
  'building-a-form/edit-an-existing-record': piece('ui/blocks/DetailForm'),
  'building-a-form/which-control-for-a-choice': { view: lazy(() => import('./Choices.vue')), instead: true },
  'building-a-list-page/shape-top-to-bottom': { view: lazy(() => import('./ListParts.vue')) },
  'building-a-list-page/states-the-page-must-show': { view: lazy(() => import('./States.vue')) },
  'building-a-settings-page/per-section': { view: view('/settings', 'The settings of the application') },
  'file-uploads-and-jobs/uploads': piece('ui/blocks/FileUpload'),
  'file-uploads-and-jobs/jobs': piece('ui/blocks/JobProgress'),
  'login-and-session/flow': { view: view('/login', 'The sign-in of the application') },
  'showing-live-data/the-four-states-every-time': { view: lazy(() => import('./States.vue')) },
  'adding-the-in-app-agent/in-the-project': piece('ui/blocks/AgentDock'),
}
