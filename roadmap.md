# Roadmap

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
- [ ] Add selected legacy videos after the admin chooses each title and VIP status, then verify the saved entries appear in the customer movie list and episode picker.

- [x] Check the reported TypeScript error against current source; `src/lib/utils.ts` has six lines, so the cited line 8 error is not present here.
- [x] Add the admin Cloudflare R2 movie-storage page, bucket usage display, video listing, and upload flow with the 20 GB display-only reference.
- [x] Verify live Cloudflare R2 access: GraphQL analytics returns bucket usage metrics and the configured R2 S3 key can list objects. The separate REST bucket/account-metrics endpoints returned 403, so the page uses the working analytics and S3 paths.
- [x] Verify the signed-in admin page, live metrics request, CORS confirmation dialog, video file selection, mobile layout, and upload gating.
- [ ] Enable the configured bucket's site-specific upload permission and verify a real video upload; blocked because the connected Cloudflare API key currently exposes no account and CORS access was denied.
- [x] Review R2 upload-permission paths: only the authenticated admin R2 page requests a temporary video-upload link and then sends the selected file directly to R2; a separate admin confirmation controls bucket CORS, and there is no silent background upload path.
- [ ] Change the live bucket CORS only after the admin confirms the selected site in the R2 page; actual Cloudflare change remains blocked until the linked API key has access to the bucket account.
- [x] Confirm CORS setup failure: S3-key CORS read returned 403. Switch the confirmation flow to Cloudflare's CORS API with an existing-rule-preserving update and explicit permission errors; keep actual bucket changes gated by the admin confirmation.