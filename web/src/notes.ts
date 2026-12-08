// web/src/notes.ts — Queries and Commands derived from the shared NotesApi.
import { Context, Layer } from "effect";
import { HttpApiClient } from "effect/http-api";
import { UiHttpApi } from "effect/ui";
import { NotesApi } from "../../src/api.ts";

export class NotesClient extends Context.Service<
  NotesClient,
  HttpApiClient.ForApi<typeof NotesApi>
>()("app/NotesClient") {
  static readonly layer = Layer.effect(
    NotesClient,
    HttpApiClient.make(NotesApi, { baseUrl: import.meta.env.VITE_API_URL }),
  );
}

export class ListNotes extends UiHttpApi.QueryService<ListNotes>()(
  "notes/ListNotes",
  {
    api: NotesApi,
    client: NotesClient,
    group: "notes",
    endpoint: "list",
    staleTime: "30 seconds",
  },
) {}

export class GetNote extends UiHttpApi.QueryService<GetNote>()(
  "notes/GetNote",
  {
    api: NotesApi,
    client: NotesClient,
    group: "notes",
    endpoint: "get",
    staleTime: "5 minutes",
  },
) {}

export class CreateNote extends UiHttpApi.CommandService<CreateNote>()(
  "notes/CreateNote",
  {
    api: NotesApi,
    client: NotesClient,
    group: "notes",
    endpoint: "create",
    invalidates: () => [ListNotes],
  },
) {}

export class RemoveNote extends UiHttpApi.CommandService<RemoveNote>()(
  "notes/RemoveNote",
  {
    api: NotesApi,
    client: NotesClient,
    group: "notes",
    endpoint: "remove",
    invalidates: () => [ListNotes, GetNote],
  },
) {}

export const NotesLayer = Layer.mergeAll(
  ListNotes.layer,
  GetNote.layer,
  CreateNote.layer,
  RemoveNote.layer,
).pipe(Layer.provide(NotesClient.layer));

export const formatDate = (ms: number) =>
  new Date(ms).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
