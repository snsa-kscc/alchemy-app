// web/src/main.ts — mounts the routed app in the browser.
import { FetchHttpClient } from "effect/http";
import { Effect, Layer } from "effect";
import { Component, Router } from "effect/ui";
import { BrowserHost, BrowserRouter } from "effect/ui/html";
import { App } from "./App.ts";
import { NotesLayer } from "./notes.ts";
import { AppRoute } from "./routes.ts";

BrowserHost.mount(
  App.pipe(Component.provide(NotesLayer)),
  Router.props(AppRoute),
  document.getElementById("app")!,
).pipe(
  Layer.provide([BrowserRouter.layer({ routes: AppRoute }), FetchHttpClient.layer]),
  Layer.launch,
  Effect.runFork,
);
