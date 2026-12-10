# Project architecture rules

- Keep Lovable AI prompts, gateway requests, and API credentials inside authenticated Edge Functions; validate admin roles server-side so clients cannot forge authorization.
- Route Cloudflare R2 app access through authenticated Edge Functions using a per-storage Cloudflare API token (admin-entered, verified against the bucket, stored only inside the AES-encrypted credentials, never returned) or else a server-linked connector slot; tokens never reach browsers, and admin roles are validated server-side.
- Manage R2 bucket CORS through Cloudflare's R2 bucket API, merging existing rules before updates because S3-key CORS access may be denied and replacement can erase rules.
- Verify the selected site's bucket CORS before issuing every R2 upload URL, including resumed multipart parts, so no upload path can bypass the user's allowlist.
- Resolve customer R2 playback in a separate authenticated Edge Function that uses the subscription-checking database helper and returns only short-lived signed URLs, keeping credentials and object locations out of browser-facing data.
- Keep admin media administration, payment reporting, and their sensitive records behind the dedicated admin-auth client and server-validated admin role; avoid granting customers access merely to simplify admin UI reads.
- Keep existing-object R2 catalog imports inside the authenticated storage manager, verifying the object exists before saving customer-visible metadata so bucket inventory alone never exposes a playable movie.
- Serve customer R2 movie listings through a narrow server projection and signal catalog changes with private, data-free Realtime broadcasts; keep R2 object locations out of customer responses.
- Share customer R2 catalog reads through a reusable hook for home and movie pages; the title/poster listing is public (user chose visibility for everyone) while playback stays sign-in gated, and live updates run only for signed-in viewers because the Realtime channel is private.
- When a storage's selected Cloudflare connector slot gets 401/403, retry the other linked slots so a wrong account choice never blocks CORS or metrics.
- Use the shared episode-upload dialog and multipart helper on series add/edit; link only server-confirmed completed catalog IDs into the draft and preserve external URLs, so both screens retain the same protected playback and CORS checks.
- Keep B2 buckets, encrypted credentials, uploads and movies in independent storage tables and B2 functions; combine only safe catalog metadata and dispatch uploads/playback by provider so R2 records and behavior remain unchanged.
- B2 automatic selection uses enabled healthy storage, priority and explicit admin limits; missing billing metrics remain unavailable rather than invented, and server-side multipart completion verifies provider parts and final object size before idempotent catalog upsert.
- Keep TeraBox unavailable for uploads and publication until approved Open Platform credentials, account upload access and playback compatibility are verified; documented token-bearing download URLs must never reach viewers.
- Bulk episode AI drafts: the browser extracts a few low-res frames per video and sends only those to the admin-checked `episode-ai-draft` function; nothing is saved or uploaded until the admin approves, and approved episodes never overwrite a slot that already has a video.
- Keep ad targeting in a shared pure helper used by customer placements and tests, so global ads remain global and series-targeted ads only show on their matching series.
- Store homepage hero eligibility on each series with a default-off field, so only explicit admin selections appear to customers.
- Keep project-transfer records behind the admin-validated `project-transfer-manager` Edge Function; only destination-side visibility of the same project ID may mark a transfer verified.
