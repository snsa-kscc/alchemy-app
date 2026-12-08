// src/bucket.ts
import * as Cloudflare from "@alchemy.run/cloudflare";
import { NOTE_TTL_DAYS } from "./api.ts";

// R2 deletes each note NOTE_TTL_DAYS after it was written.
export const Bucket = Cloudflare.R2.Bucket("Bucket", {
  lifecycleRules: [
    {
      id: "expire-notes",
      deleteObjectsTransition: {
        condition: { type: "Age", maxAge: 60 * 60 * 24 * NOTE_TTL_DAYS },
      },
    },
  ],
});
