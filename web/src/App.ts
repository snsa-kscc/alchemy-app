// web/src/App.ts — the shell: header, the page for the current route, and toasts.
import { Schema } from "effect";
import { Component, Head, Router, UiSchema } from "effect/ui";
import { Html, HtmlHead } from "effect/ui/html";
import { Toaster, ToasterRelay, ToastProvider } from "effect/ui/kit";
import { NOTE_TTL_DAYS } from "../../src/api.ts";
import { NewNote } from "./pages/NewNote.ts";
import { NotePage } from "./pages/NotePage.ts";
import { NotesIndex } from "./pages/NotesIndex.ts";
import { AppRoute } from "./routes.ts";

const AppMessage = UiSchema.TaggedEnum({ ChangedRoute: { route: AppRoute } });

// The root holds the route: the first one comes in through props, every later
// one arrives from the Router as a message.
export const App = Html.component({
  name: "App",
  props: Schema.Struct({ route: AppRoute }),
  model: Schema.Struct({ route: AppRoute }),
  message: AppMessage,
}).make({
  init: ($) => ({ route: $.props.route }),
  update: { ChangedRoute: (_, { route }) => ({ route }) },
  subscriptions: ({ model }) => [
    Router.subscription(AppRoute, model.route, (route) =>
      AppMessage.ChangedRoute({ route }),
    ),
  ],
  head: () => [
    Head.titleTemplate((title) => `${title} · Notes`),
    HtmlHead.lang("en"),
  ],
  view: (h, { route }) =>
    ToastProvider(h, {
      props: { limit: 3 },
      view: (toasts) =>
        h.div.class("shell").children(
          h.header.class("top").children(
            h.a.class("brand").attr("href", AppRoute.Index.href()).children("Notes"),
            h.span
              .class("muted")
              .children(`Notes expire after ${NOTE_TTL_DAYS} days`),
            h.a.class("button").attr("href", AppRoute.New.href()).children("New note"),
          ),
          h.main(
            AppRoute.match(route, {
              Index: (r) => NotesIndex(h, { key: AppRoute.printPath(r) }),
              New: (r) => NewNote(h, { key: AppRoute.printPath(r) }),
              Note: (r) =>
                NotePage(h, {
                  key: AppRoute.printPath(r),
                  props: { id: r.params.id },
                }),
              NotFound: () => h.section(h.h1("Page not found")),
            }),
          ),
          ToasterRelay(h, {}),
          toasts.viewport(h.div.class("toasts")).children(
            toasts.toasts.map((toast) =>
              toasts.root({ element: h.div.class("toast"), toast }).children(
                toasts.title({ element: h.strong, toast }).children(toast.title),
                toast.description !== undefined &&
                  toasts
                    .description({ element: h.p, toast })
                    .children(toast.description),
                toasts
                  .close({ element: h.button.attr("aria-label", "Dismiss"), toast })
                  .children("×"),
              ),
            ),
          ),
        ),
    }),
}).pipe(Component.provide(Toaster.layer));
