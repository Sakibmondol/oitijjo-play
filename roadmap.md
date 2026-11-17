# Roadmap

- [ ] Complete approved multi-R2 manager: dynamic connection CRUD/health, storage-specific uploads, multipart sessions/history, and safely isolated media records.
- [ ] Connect uploaded R2 movies to the standalone movie catalog and the existing episode picker without changing old external video links.
- [ ] Validate the new authenticated storage and playback flows, run relevant tests, and inspect preview build/runtime signals.
- [ ] Validate legacy single-R2 migration only if runtime credentials and provider access allow; do not move/delete existing objects automatically.

- [x] Check the reported TypeScript error against current source; `src/lib/utils.ts` has six lines, so the cited line 8 error is not present here.
- [x] Add the admin Cloudflare R2 movie-storage page, bucket usage display, video listing, and upload flow with the 20 GB display-only reference.
- [x] Verify live Cloudflare R2 access: GraphQL analytics returns bucket usage metrics and the configured R2 S3 key can list objects. The separate REST bucket/account-metrics endpoints returned 403, so the page uses the working analytics and S3 paths.
- [x] Verify the signed-in admin page, live metrics request, CORS confirmation dialog, video file selection, mobile layout, and upload gating.
- [ ] Enable the configured bucket's site-specific upload permission and verify a real video upload; blocked until an admin signs in and confirms the change in the R2 page.
- [x] Review R2 upload-permission paths: only the authenticated admin R2 page requests a temporary video-upload link and then sends the selected file directly to R2; a separate admin confirmation controls bucket CORS, and there is no silent background upload path.
- [ ] Change the live bucket CORS only after the user confirms whether to enable the published site alone or both published and preview sites; current CORS settings could not be read, so preserving existing rules cannot yet be verified.