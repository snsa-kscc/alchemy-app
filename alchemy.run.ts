// alchemy.run.ts
import * as Alchemy from "alchemy";
import * as Cloudflare from "@alchemy.run/cloudflare";
import * as Effect from "effect/Effect";
import { Bucket } from "./src/bucket.ts";
import Worker from "./src/worker.ts";

export default Alchemy.Stack(
  "AlchemyApp",
  {
    providers: Cloudflare.providers(),
    state: Cloudflare.state(),
  },
  Effect.gen(function* () {
    const bucket = yield* Bucket;
    const worker = yield* Worker;
    const web = yield* Cloudflare.Website.Vite("Website", {
      rootDir: "./web",
      // Unknown paths such as /notes/abc serve index.html; the app's Router handles them.
      assets: { notFoundHandling: "single-page-application" },
      env: { VITE_API_URL: worker.url.as<string>() },
    });

    return {
      bucketName: bucket.bucketName,
      apiUrl: worker.url,
      webUrl: web.url,
    };
  }),
);
