// src/worker.ts — serves NotesApi from R2.
import * as Cloudflare from "@alchemy.run/cloudflare";
import { Effect, FileSystem, Layer, Path, Schema } from "effect";
import { Etag, HttpPlatform, HttpRouter } from "effect/http";
import { HttpApiBuilder } from "effect/http-api";
import {
  Note,
  NOTE_TTL_DAYS,
  NoteNotFound,
  NotesApi,
  type NoteSummary,
} from "./api.ts";
import { Bucket } from "./bucket.ts";

const TTL_MS = NOTE_TTL_DAYS * 24 * 60 * 60 * 1000;
const PREFIX = "notes/";
const ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

// 10 chars of a 64-symbol alphabet = 60 random bits; 256 % 64 === 0, so unbiased.
const newId = () =>
  Array.from(
    crypto.getRandomValues(new Uint8Array(10)),
    (b) => ALPHABET[b % 64],
  ).join("");

const decodeNote = Schema.decodeUnknownEffect(Schema.fromJsonString(Note));

// Workers have no filesystem; the API never serves files, so a no-op one is enough.
const HttpPlatformWeb = HttpPlatform.layer.pipe(
  Layer.provide(FileSystem.layerNoop({})),
);

export default Cloudflare.Worker(
  "Worker",
  { main: import.meta.url },
  Effect.gen(function* () {
    const bucket = yield* Cloudflare.R2.ReadWriteBucket(Bucket);

    // R2 lifecycle deletion is lazy, so expired notes are hidden here too.
    const isLive = (n: { expiresAt: number }) => n.expiresAt > Date.now();

    const notes = HttpApiBuilder.group(NotesApi, "notes", (handlers) =>
      handlers
        .handle("list", () =>
          Effect.gen(function* () {
            const listed = yield* bucket.list({
              prefix: PREFIX,
              limit: 1000,
              include: ["customMetadata"],
            });
            return listed.objects
              .map(
                (o): NoteSummary => ({
                  id: o.key.slice(PREFIX.length),
                  title: o.customMetadata?.title ?? "(untitled)",
                  createdAt: Number(o.customMetadata?.createdAt ?? 0),
                  expiresAt: Number(o.customMetadata?.expiresAt ?? 0),
                }),
              )
              .filter(isLive)
              .sort((a, b) => b.createdAt - a.createdAt);
          }).pipe(Effect.orDie),
        )
        .handle("get", ({ params: { id } }) =>
          Effect.gen(function* () {
            const object = yield* bucket.get(PREFIX + id).pipe(Effect.orDie);
            if (object === null) return yield* new NoteNotFound({ id });
            const note = yield* object.text().pipe(
              Effect.flatMap(decodeNote),
              Effect.orDie,
            );
            if (!isLive(note)) return yield* new NoteNotFound({ id });
            return note;
          }),
        )
        .handle("create", ({ payload }) =>
          Effect.gen(function* () {
            const createdAt = Date.now();
            const note: Note = {
              id: newId(),
              title: payload.title,
              body: payload.body,
              createdAt,
              expiresAt: createdAt + TTL_MS,
            };
            yield* bucket.put(PREFIX + note.id, JSON.stringify(note), {
              httpMetadata: { contentType: "application/json" },
              customMetadata: {
                title: note.title,
                createdAt: String(note.createdAt),
                expiresAt: String(note.expiresAt),
              },
            });
            return note;
          }).pipe(Effect.orDie),
        )
        .handle("remove", ({ params: { id } }) =>
          bucket.delete(PREFIX + id).pipe(Effect.orDie),
        ),
    );

    return {
      fetch: yield* HttpRouter.toHttpEffect(
        HttpApiBuilder.layer(NotesApi).pipe(
          Layer.provide(notes),
          Layer.provide([Etag.layer, HttpPlatformWeb, Path.layer]),
          Layer.provide(
            HttpRouter.cors({
              allowedOrigins: ["*"],
              allowedMethods: ["GET", "POST", "DELETE", "OPTIONS"],
              // Effect's HTTP client propagates its trace context on every request.
              allowedHeaders: ["Content-Type", "traceparent", "b3"],
            }),
          ),
        ),
      ),
    };
  }).pipe(Effect.provide(Cloudflare.R2.ReadWriteBucketBinding)),
);
