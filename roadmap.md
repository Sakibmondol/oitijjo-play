# Roadmap

- [ ] Complete the admin project-transfer workflow: manual tracking and audit history are built; waiting for the workspace owner to create/link the Lovable OAuth client with offline access before account connection, project listing, and destination verification. Lovable API cannot initiate ownership transfer; the app must guide the native transfer and verify the same project ID in the destination before marking success. Owner confirmed they will set up the client.

- [ ] Build customer domain connections that actually serve the app over HTTPS; blocked on moving the live app to a hosting provider that supports multiple customer domains and granting access to that provider. Lovable hosting supports a project domain, not per-customer domain routing.

- [x] Add an explicit default-off home-banner field for series, admin add/edit switch, and customer hero filtering; selected banners open their matching series. Verified the selection rule, 46 tests, mobile admin forms, and banner click path without saving test records.

- [x] Audit the shared class-name helper and its 45 UI callers for number-versus-text mistakes; `src/lib/utils.ts` has six lines, the reported line 8 is absent, the app build is OK, ESLint has 0 errors, and all 45 tests pass.

- [x] Add series-specific ad targeting in admin; customer placements show only matching active series ads, while unassigned ads remain global. Verified the admin selector, placement validation, and targeting rules.

- [x] Read the official TeraBox documentation and add an isolated admin readiness page; OAuth, three-stage uploads and HLS are documented, but download URLs require account tokens and must not be exposed.
- [ ] Verify approved TeraBox Open Platform app credentials, account upload access and file limits; waiting for the owner's confirmation and approved credentials.
- [ ] Implement and test TeraBox connection, upload/completion, metadata and protected playback after approved account access is verified; no active TeraBox upload/provider or credential capture yet, R2/B2 unchanged.

- [x] Add independent Backblaze B2 multi-bucket administration, encrypted connections, multipart media uploads, protected playback, provider selection, and honest unavailable-metric reporting without changing existing R2 records or functionality; signed-in desktop/mobile admin checks and 27 focused tests pass.
- [ ] Verify real B2 connection, upload, range/seek playback, and admin/customer flows; requires a working B2 bucket connection.

- [x] Add direct R2 upload for series episodes in both admin add/edit forms, linking completed catalog IDs while preserving external links; home catalog titles/posters remain public.
- [x] Show R2 catalog movies (public titles/posters) on the customer home page; playback requires sign-in.
- [x] Verify the admin R2 movie list in its isolated admin session; also verified a real R2 upload through the unified provider picker, exactly one catalog entry, customer playback, and temporary-file cleanup.

- [x] Fix R2 movie visibility after upload with a safe customer catalog response and immediate live updates; update the episode picker to use the same safe read path.
- [x] Add admin movie editing, secure preview, and confirmed permanent deletion of both the catalog record and its R2 object (user confirmed).

- [x] Replace demo earnings figures with approved payments and active subscriptions; export the complete report as CSV and a print-ready PDF.

- [x] Sweep all video upload surfaces and enforce the selected-site bucket permission check on legacy and multipart upload-link issuance; keep file-link fields and playback distinct from file uploads.
- [x] Surface Cloudflare HTTP status and permission details in the CORS confirmation dialog and keep it open on failure.

- [x] Complete approved multi-R2 manager: dynamic connection CRUD/health, storage-specific multipart uploads, separate queues/history, and safe media records.
- [x] Connect uploaded R2 movies to a customer movie catalog and existing episode picker without changing old external video links.
- [x] Validate server-authorized customer playback, admin storage flows, relevant tests, and preview build/runtime signals.
- [x] Import the legacy single-R2 settings into the new manager and verify its existing bucket files remain visible without moving or deleting objects.
- [x] Add a secure admin action to import the existing single-R2 settings into the new storage list without moving or changing bucket files.
- [x] Add an admin action to catalog existing bucket video files without moving or changing the source objects.
- [x] Add a form for admins to choose catalog titles and VIP status for existing bucket videos, with server-side object verification before catalog entry.
- [ ] Add selected legacy videos after the admin chooses each title and VIP status, then verify the saved entries appear in the customer movie list and episode picker; waiting for the admin's file and title choices.

- [x] Check the reported TypeScript error against current source; `src/lib/utils.ts` has six lines, so the cited line 8 error is not present here.
- [x] Add the admin Cloudflare R2 movie-storage page, bucket usage display, video listing, and upload flow with the 20 GB display-only reference.
- [x] Verify live Cloudflare R2 access: GraphQL analytics returns bucket usage metrics and the configured R2 S3 key can list objects. The separate REST bucket/account-metrics endpoints returned 403, so the page uses the working analytics and S3 paths.
- [x] Verify the signed-in admin page, live metrics request, CORS confirmation dialog, video file selection, mobile layout, and upload gating.
- [x] Run a real new R2 episode video upload, save its movie ID through the series form, read it back in the edit form, and verify signed-in customer playback; temporary test series and R2 object removed afterward.
- [x] Review R2 upload-permission paths: only the authenticated admin R2 page requests a temporary video-upload link and then sends the selected file directly to R2; a separate admin confirmation controls bucket CORS, and there is no silent background upload path.
- [x] Confirm the selected-site CORS update after admin confirmation; existing CORS rules were preserved.
- [x] Confirm CORS setup failure: S3-key CORS read returned 403. Switch the confirmation flow to Cloudflare's CORS API with an existing-rule-preserving update and explicit permission errors; keep actual bucket changes gated by the admin confirmation.
- [x] Check the newly reported `utils.ts` TypeScript error and attached prompt note; current file has six lines and TypeScript check passes.
- [x] Add per-storage Cloudflare connector selection so each storage uses its own linked account for CORS, upload checks, and metrics; keep raw tokens out of app records.
- [x] Verify both project-linked Cloudflare accounts against their R2 bucket inventory; `movieapp2` and `movie-storage-01` are in their expected separate accounts.
- [ ] Verify each saved R2 storage record selects its matching Cloudflare account slot; requires a signed-in admin storage view.
- [x] Treat a bucket with no CORS policy yet (Cloudflare 404 / 10059) as empty so the first upload permission can be added.
- [x] Add and verify the preview origin on `movieapp2`'s existing upload CORS rule while preserving the published origin, PUT/GET/HEAD, wildcard headers, ETag exposure, and 3600-second max age.

- [x] Check the repeated `utils.ts` TypeScript report and attached prompt note; current file has six lines and TypeScript check passes.

- [x] Check the latest `utils.ts` TypeScript report and attached prompt note; current file has six lines and TypeScript check passes.
