// web/src/pages/NotePage.ts — one note, rendered, with a confirmed delete.
import { Option, Schema } from "effect";
import { AsyncResult } from "effect/reactivity";
import { Command, Head, Router, UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";
import { ToastProvider } from "effect/ui/kit";
import { NoteId } from "../../../src/api.ts";
import { markdown } from "../Markdown.ts";
import { formatDate, GetNote, RemoveNote } from "../notes.ts";
import { AppRoute } from "../routes.ts";

const Navigation = Router.navigable(AppRoute);

const NotePageMessage = UiSchema.TaggedEnum({
  ClickedDelete: {},
  ClosedDialog: {},
  SubmittedDeleteForm: { choice: Schema.String },
  SucceededDelete: {},
  FailedDelete: { reason: Schema.String },
});

export const NotePage = Html.component({
  name: "NotePage",
  props: Schema.Struct({ id: NoteId }),
  model: Schema.Struct({ confirming: Schema.Boolean }),
  message: NotePageMessage,
  queries: {
    note: { query: GetNote, args: ({ props }) => ({ params: { id: props.id } }) },
  },
}).make({
  init: () => ({ confirming: false }),
  update: {
    ClickedDelete: ($) => $.evolve({ confirming: true }),
    ClosedDialog: ($) => $.evolve({ confirming: false }),
    SubmittedDeleteForm: ($, { choice }) =>
      choice === "delete"
        ? $.evolve({ confirming: false }).run(
            RemoveNote.make({ params: { id: $.props.id } }).pipe(
              Command.match({
                onSuccess: () => NotePageMessage.SucceededDelete(),
                onFailure: (error) =>
                  NotePageMessage.FailedDelete({ reason: error.message }),
              }),
            ),
          )
        : $.evolve({ confirming: false }),
    SucceededDelete: ($) =>
      $.send(ToastProvider, {
        _tag: "RequestedAdd",
        toast: { id: crypto.randomUUID(), title: "Note deleted", type: "success" },
      }).run(Navigation.Index.push().pipe(Command.asNoop)),
    FailedDelete: ($, { reason }) =>
      $.send(ToastProvider, {
        _tag: "RequestedAdd",
        toast: {
          id: crypto.randomUUID(),
          title: "The note couldn't be deleted",
          description: reason,
          type: "error",
          priority: "high",
        },
      }),
  },
  head: ({ queries }) => [
    Head.title(
      AsyncResult.isSuccess(queries.note) ? queries.note.value.title : "Note",
    ),
  ],
  view: (h, { confirming }) =>
    AsyncResult.match(h.queries.note, {
      onInitial: () => h.p.class("muted").children("Loading note…"),
      onFailure: (failure) =>
        Option.exists(
          AsyncResult.error(failure),
          (error) => error._tag === "NoteNotFound",
        )
          ? h.section(
              h.h1("Note not found"),
              h.p("It may have expired or been deleted."),
            )
          : h.p.attr("role", "alert").children("Couldn't load this note."),
      onSuccess: ({ value: note }) =>
        h.article.class("note").children(
          h.header.children(
            h.h1(note.title),
            h.p
              .class("muted")
              .children(
                `Created ${formatDate(note.createdAt)} · expires ${formatDate(note.expiresAt)}`,
              ),
          ),
          markdown(h, note.body),
          h.footer.children(
            h.button
              .attr("type", "button")
              .class("danger")
              .disabled(h.isRunning(RemoveNote))
              .on("click", NotePageMessage.ClickedDelete())
              .children(h.isRunning(RemoveNote) ? "Deleting…" : "Delete"),
          ),
          h.dialog
            .attr("aria-label", "Delete this note?")
            .modal(confirming)
            .on("close", NotePageMessage.ClosedDialog())
            .children(
              h.h2("Delete this note?"),
              h.p("This can't be undone."),
              h.form
                .on("submit", ({ entries }) =>
                  NotePageMessage.SubmittedDeleteForm({
                    choice: entries.find(([name]) => name === "choice")?.[1] ?? "",
                  }),
                )
                .children(
                  h.button
                    .attrs({ name: "choice", value: "keep" })
                    .children("Keep it"),
                  h.button
                    .attrs({ name: "choice", value: "delete" })
                    .class("danger")
                    .children("Delete"),
                ),
            ),
        ),
    }),
});
