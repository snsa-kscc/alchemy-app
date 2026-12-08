// web/src/pages/NotesIndex.ts — the list of live notes, newest first.
import { Schema } from "effect";
import { AsyncResult } from "effect/reactivity";
import { Head } from "effect/ui";
import { Html } from "effect/ui/html";
import { formatDate, ListNotes } from "../notes.ts";
import { AppRoute } from "../routes.ts";

export const NotesIndex = Html.component({
  name: "NotesIndex",
  model: Schema.Null,
  message: Schema.Never,
  queries: { notes: { query: ListNotes, args: () => ({}) } },
}).make({
  init: () => null,
  update: ($) => $.model,
  head: () => [Head.title("All notes")],
  view: (h) =>
    h.section(
      h.h1("Notes"),
      AsyncResult.match(h.queries.notes, {
        onInitial: () => h.p.class("muted").children("Loading notes…"),
        onFailure: () =>
          h.p.attr("role", "alert").children("The notes couldn't be loaded."),
        onSuccess: ({ value: notes }) =>
          notes.length === 0
            ? h.p.class("empty").children(
                "No notes yet. ",
                h.a.attr("href", AppRoute.New.href()).children("Write the first one"),
              )
            : h.ul.class("note-list").children(
                notes.map((note) =>
                  h.li.key(note.id).children(
                    h.a
                      .attr("href", AppRoute.Note.href({ params: { id: note.id } }))
                      .children(note.title),
                    h.span
                      .class("muted")
                      .children(`expires ${formatDate(note.expiresAt)}`),
                  ),
                ),
              ),
      }),
    ),
});
