// web/src/routes.ts — every URL the app understands. Build links with these, never by hand.
import { Route } from "effect/ui";
import { NoteId } from "../../src/api.ts";

export const AppRoute = Route.union({
  Index: Route.make("/"),
  New: Route.make("/new"),
  Note: Route.make("/notes/:id", { params: { id: NoteId } }),
  NotFound: Route.make("/*"),
});
