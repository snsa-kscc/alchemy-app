// src/api.ts — the one contract the Worker serves and the UI calls.
import { Schema } from "effect";
import {
  HttpApi,
  HttpApiEndpoint,
  HttpApiGroup,
} from "effect/http-api";

export const NOTE_TTL_DAYS = 7;
export const MAX_TITLE = 120;
export const MAX_BODY = 64 * 1024;

export const NoteId = Schema.String.check(
  Schema.isPattern(/^[A-Za-z0-9_-]{10}$/),
);

export const NewNote = Schema.Struct({
  title: Schema.String.check(
    Schema.isTrimmed(),
    Schema.isNonEmpty(),
    Schema.isMaxLength(MAX_TITLE),
  ),
  body: Schema.String.check(Schema.isNonEmpty(), Schema.isMaxLength(MAX_BODY)),
});
export type NewNote = typeof NewNote.Type;

export const NoteSummary = Schema.Struct({
  id: NoteId,
  title: Schema.String,
  createdAt: Schema.Number,
  expiresAt: Schema.Number,
});
export type NoteSummary = typeof NoteSummary.Type;

export const Note = Schema.Struct({
  ...NoteSummary.fields,
  body: Schema.String,
});
export type Note = typeof Note.Type;

export class NoteNotFound extends Schema.TaggedError<NoteNotFound>()(
  "NoteNotFound",
  { id: Schema.String },
  { httpApiStatus: 404 },
) {}

const idParams = { id: NoteId };

export class NotesGroup extends HttpApiGroup.make("notes").add(
  HttpApiEndpoint.get("list", "/api/notes", {
    success: Schema.Array(NoteSummary),
  }),
  HttpApiEndpoint.get("get", "/api/notes/:id", {
    params: idParams,
    success: Note,
    error: NoteNotFound,
  }),
  HttpApiEndpoint.post("create", "/api/notes", {
    payload: NewNote,
    success: Note,
  }),
  HttpApiEndpoint.delete("remove", "/api/notes/:id", {
    params: idParams,
  }),
) {}

export class NotesApi extends HttpApi.make("NotesApi").add(NotesGroup) {}
