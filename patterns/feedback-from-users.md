---
name: Feedback from users
tier: pattern
line: Every project takes feedback and has a page to work through it; the server side, start to end
intent: [feedback backend, feedback table, bug report api, createFeedback, updateFeedback, switch feedback off, store feedback, goose migration feedback, screenshot size limit, who reads feedback]
uses: [FeedbackCapture, Feedback, session, submit]
livewire: true
status: ready
---

# Feedback from users

Every project has both halves from its first start (D211): "Send feedback" in the menu of the account, and a page for administrators where what was sent is
read, planned and done. Without a server `src/mock/feedback.ts` answers. This is what a server needs: one table, three reads, two calls.
Go, sqlc, goose, [livewire](https://github.com/govengers/livewire). Off only when somebody asks for that, in one place:

```ts
// src/feedback.ts: main.ts, App.vue and router.ts read it. users: false: no menu entries, no route, nothing is sent.
export const feedback = Object.freeze<{ users: boolean; commentary: Open }>({ users: true, commentary: 'dev' })
```

The code stays in the project, so the switch goes back the same way. Switched off, and the server is not to have the reads and calls below either: then
`bun run check` finds their names missing in `@/api/api`. Delete `src/pages/Feedback/`, and what reads `feedback.users` in `src/App.vue`, `src/router.ts` and `src/main.ts`. The file stays:
it also says who may speak [commentary](../ui/blocks/Commentary/Commentary.md), which needs no server.

## The table

```sql
-- +goose Up
CREATE TABLE feedback (
    id          uuid PRIMARY KEY DEFAULT uuidv7(), -- PostgreSQL 18; before it gen_random_uuid()
    type        text NOT NULL CHECK (type IN ('bug', 'idea', 'question')),
    text        text NOT NULL CHECK (text <> '' AND length(text) <= 10000),
    about       text CHECK (length(about) <= 500),
    severity    text CHECK (severity IN ('low', 'medium', 'high', 'critical')),
    environment jsonb,
    entries     jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(entries) = 'array'),
    screenshot  text CHECK (length(screenshot) <= 1000000),
    page        text GENERATED ALWAYS AS (left(environment ->> 'url', 2000)) STORED,
    status      text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'planned', 'done', 'declined')),
    priority    bigint NOT NULL DEFAULT 0 CHECK (priority BETWEEN 0 AND 3), -- 3 high, 2 normal, 1 low, 0 none
    note        text NOT NULL DEFAULT '' CHECK (length(note) <= 10000),
    done_in     text NOT NULL DEFAULT '' CHECK (length(done_in) <= 100 AND (done_in = '' OR status = 'done')),
    created_by  uuid NOT NULL REFERENCES users (id),
    updated_by  uuid NOT NULL REFERENCES users (id),
    created_at  timestamptz NOT NULL DEFAULT now(),
    updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX feedback_created_at ON feedback (created_at DESC, id DESC);
CREATE INDEX feedback_created_by ON feedback (created_by, created_at);

-- +goose Down
DROP TABLE feedback;
```

livewire's `postgresadapter.TriggerSQL("feedback")` belongs into the same migration, or nobody sees a new report without a reload.

```sql
-- name: UpdateFeedback :execrows
UPDATE feedback SET
    status     = coalesce(sqlc.narg(status), status),
    priority   = coalesce(sqlc.narg(priority), priority),
    note       = coalesce(sqlc.narg(note), note),
    done_in    = CASE WHEN coalesce(sqlc.narg(status), status) = 'done' THEN coalesce(sqlc.narg(done_in), done_in) ELSE '' END,
    updated_by = @updated_by, updated_at = now()
WHERE id = @id;
```

## The reads and the calls

```go
livewire.NewResource("feedback", "/feedback", &livewire.ResourceOptions[api.Feedback]{
	Description: "What users reported. The item read adds what came along: environment, entries and the picture.",
	Tables:      []string{"feedback", "users"},
	Read:        authorization.IsAdmin(),
	Fields:      feedbackFields,
	DefaultSort: []query.SortTerm{{Field: "createdAt", Descending: true}},
	Cursor:      true, // the page loads fifty and then more
	Item:        &livewire.ItemKey{Parameter: "id", Field: "id"},
	List: c.list, Get: c.get, Distinct: c.distinct, // the numbers of the views
}),
livewire.NewMutation("createFeedback", http.MethodPost, "/feedback", &livewire.MutationOptions[livewire.NoParameters, api.CreateFeedback, api.FeedbackReceipt]{
	Check: authorization.IsActive(), Status: http.StatusCreated, Handle: c.create,
}),
livewire.NewMutation("updateFeedback", http.MethodPatch, "/feedback/{id}", &livewire.MutationOptions[api.FeedbackParameters, api.UpdateFeedback, api.Feedback]{
	Check: authorization.IsAdmin(), Effect: livewire.Upserts("feedback"), Handle: c.update,
}),
```

| Field | Column | Filter, sort, search |
|-------|--------|----------------------|
| `id`, `type`, `severity`, `status` | the same; the last three are `query.TypeEnum` | filter |
| `text`, `about`, `page` | the same | search |
| `createdByName` | the name in `users`, joined over `created_by` | search |
| `priority`, `createdAt`, `updatedAt` | the same | sort |
| `createdBy`, `note`, `doneIn` | the same | none |
| `environment`, `entries`, `screenshot` | the same | none, and `Detail: true`: a list must not carry fifty pictures |

- The names of the Go types are those of the client: `Feedback`, `CreateFeedback`, `UpdateFeedback`, `FeedbackReceipt` (`id`, `createdAt`), and `FeedbackType`, `FeedbackSeverity`, `FeedbackStatus` as named strings, each
  with its values in `generate.Options.Enums` (`generate.EnumOf`).
- `CreateFeedback` is what the form sends: `type`, `text`, `severity`, `environment`, `entries`, `screenshot`, and `about` with `omitempty`. `UpdateFeedback` is pointers with `omitempty`: only what changes comes.
  Nothing there is null: an empty note is `""`, no priority is `0`.
- `updateFeedback` answers the whole report with `createdByName`, read again after the update; no row updated is `livewire.NotFound()`.

## Limits

- **Size.** livewire takes bodies up to 1 MiB (`ginadapter.Options.MaximumBodyBytes`), and the picture is a data URL of some hundred KB. Keep that, and the picture below the check of the column:
  `scale: 0.5` and JPEG in the hook of [FeedbackCapture](../ui/blocks/FeedbackCapture/FeedbackCapture.md). A proxy in front has a limit of its own.
- **Rate.** `create` counts what this person has sent in the last hour (`feedback_created_by` serves it) and refuses from the twenty-first on:
  `livewire.Invalid(map[string]string{"text": "You have sent 20 reports in the last hour. Try again later."})`. The form shows a sentence at its field, and the draft stays.
- **Picture.** Take only what begins with `data:image/png;base64,`, `data:image/jpeg;base64,` or `data:image/webp;base64,`. The page checks it again.

## Rules

- **Who may.** Everybody who is signed in sends; only `admin` reads and decides. The route asks for the role (`meta.role`), which spares people a dead end; `Check` and `Read` are what protects.
- **Who and when** come from the server: `created_by`, `updated_by` and both times. A body that names them is refused, not believed.
- **It stays here.** No report goes to a tracker, a chat or a mail by itself. A mail says that there is one and links to it. Whoever wants an issue takes "Copy as a task", which leaves the name out.
- **How long.** Once a day: the picture, the environment and the entries of what was done or declined 90 days ago become `NULL`, `NULL` and `'[]'`; after two years the report goes. Say both where the application says what it keeps.
- **Someone leaves.** `created_by` holds the user. Where accounts are deleted, let it be `NULL` (`ON DELETE SET NULL`, join with `LEFT JOIN`) and answer `createdByName` as `""`: the page says so.

Checked when: a member's `GET /api/v1/feedback` is 403, a report sent in one browser shows in the other without a reload, a body over the limit says so in the form, and `bun run check` is clean with the generated client.
