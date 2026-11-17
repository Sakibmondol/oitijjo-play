# Roadmap

- [x] Check the reported TypeScript error against current source; `src/lib/utils.ts` has six lines, so the cited line 8 error is not present here.
- [x] Add the admin Cloudflare R2 movie-storage page, bucket usage display, video listing, and upload flow with the 20 GB display-only reference.
- [x] Verify live Cloudflare R2 access: GraphQL analytics returns bucket usage metrics and the configured R2 S3 key can list objects. The separate REST bucket/account-metrics endpoints returned 403, so the page uses the working analytics and S3 paths.
- [x] Verify the signed-in admin page, live metrics request, CORS confirmation dialog, video file selection, mobile layout, and upload gating.
- [ ] Verify an actual video upload after the admin explicitly enables the bucket's site-specific CORS rule; the live upload and bucket setting were not changed during validation.