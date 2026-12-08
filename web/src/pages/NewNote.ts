// web/src/pages/NewNote.ts — write a note with live Markdown preview, then save it.
import { Option, Schema } from "effect";
import { Command, Head, Router, UiSchema, Validation } from "effect/ui";
import { Html } from "effect/ui/html";
import { ToastProvider } from "effect/ui/kit";
import { MAX_BODY, MAX_TITLE, Note } from "../../../src/api.ts";
import { markdown } from "../Markdown.ts";
import { CreateNote } from "../notes.ts";
import { AppRoute } from "../routes.ts";

const Navigation = Router.navigable(AppRoute);
const Rule = Validation.Rule;

// The client-side mirror of NewNote in src/api.ts; the server still checks.
const NoteForm = Validation.make(
  {
    title: {
      required: "Give the note a title",
      rules: [
        [(title) => title.trim() !== "", "Give the note a title"],
        Rule.maxLength(MAX_TITLE, `At most ${MAX_TITLE} characters`),
      ],
    },
    body: {
      required: "Write something",
      rules: [Rule.maxLength(MAX_BODY, `At most ${MAX_BODY / 1024} KB`)],
    },
  },
  { mode: "onBlur" },
);

const Field = Schema.Literals(["title", "body"]);

const NewNoteMessage = UiSchema.TaggedEnum({
  ChangedField: { name: Field, value: Schema.String },
  LeftField: { name: Field },
  SubmittedForm: {},
  SucceededCreate: { note: Note },
  FailedCreate: { reason: Schema.String },
});

export const NewNote = Html.component({
  name: "NewNote",
  model: Schema.Struct({ form: NoteForm.State }),
  message: NewNoteMessage,
}).make({
  init: () => ({ form: NoteForm.init({ title: "", body: "" }) }),
  update: {
    ChangedField: ($, { name, value }) =>
      $.evolve({ form: NoteForm.change(name, value) }),
    LeftField: ($, { name }) => $.evolve({ form: NoteForm.blur(name) }),
    SubmittedForm: ($) => {
      const form = NoteForm.submit($.model.form);
      return Option.match(NoteForm.validate(form).value, {
        onNone: () => ({ form }),
        onSome: ({ title, body }) =>
          $.set({ form }).run(
            CreateNote.make({ payload: { title: title.trim(), body } }).pipe(
              Command.match({
                onSuccess: (note) => NewNoteMessage.SucceededCreate({ note }),
                onFailure: (error) =>
                  NewNoteMessage.FailedCreate({ reason: error.message }),
              }),
            ),
          ),
      });
    },
    SucceededCreate: ($, { note }) =>
      $.send(ToastProvider, {
        _tag: "RequestedAdd",
        toast: { id: crypto.randomUUID(), title: `Saved “${note.title}”`, type: "success" },
      }).run(
        Navigation.Note.push({ params: { id: note.id } }).pipe(Command.asNoop),
      ),
    FailedCreate: ($, { reason }) =>
      $.send(ToastProvider, {
        _tag: "RequestedAdd",
        toast: {
          id: crypto.randomUUID(),
          title: "The note couldn't be saved",
          description: reason,
          type: "error",
          priority: "high",
        },
      }),
  },
  head: () => [Head.title("New note")],
  view: (h, { form }) => {
    const { fields } = NoteForm.validate(form);
    const saving = h.isRunning(CreateNote);
    const error = (name: typeof Field.Type) =>
      h.p
        .class("field-error")
        .attr("id", h.id(`${name}-error`))
        .children(fields[name]._tag === "Invalid" ? fields[name].errors[0] : null);
    const invalid = (name: typeof Field.Type) =>
      fields[name]._tag === "Invalid" ? "true" : undefined;

    return h.section(
      h.h1("New note"),
      h.form
        .class("editor")
        .attr("novalidate", "")
        .on("submit", NewNoteMessage.SubmittedForm())
        .children(
          h.label.attr("for", h.id("title")).children("Title"),
          h.input
            .attrs({
              id: h.id("title"),
              "aria-invalid": invalid("title"),
              "aria-describedby": h.id("title-error"),
            })
            .value(fields.title.value)
            .on("input", ({ value }) =>
              NewNoteMessage.ChangedField({ name: "title", value }),
            )
            .on("blur", NewNoteMessage.LeftField({ name: "title" })),
          error("title"),
          h.div.class("split").children(
            h.div.children(
              h.label.attr("for", h.id("body")).children("Markdown"),
              h.textarea
                .attrs({
                  id: h.id("body"),
                  rows: "16",
                  "aria-invalid": invalid("body"),
                  "aria-describedby": h.id("body-error"),
                })
                .value(fields.body.value)
                .on("input", ({ value }) =>
                  NewNoteMessage.ChangedField({ name: "body", value }),
                )
                .on("blur", NewNoteMessage.LeftField({ name: "body" })),
              error("body"),
            ),
            h.div.children(
              h.span.class("label").children("Preview"),
              h.div
                .class("preview")
                .attr("aria-live", "polite")
                .children(
                  fields.body.value === ""
                    ? h.p.class("muted").children("Nothing to preview yet.")
                    : markdown(h, fields.body.value),
                ),
            ),
          ),
          h.button
            .attr("type", "submit")
            .disabled(saving)
            .children(saving ? "Saving…" : "Save note"),
        ),
    );
  },
});
