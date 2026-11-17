# Roadmap

- [x] Check the reported TypeScript error against current source; `src/lib/utils.ts` has six lines, so the cited line 8 error is not present here.
- [x] Add the admin Cloudflare R2 movie-storage page, account-level usage display, video listing, and upload flow with the 20 GB display-only reference.
- [x] Verify live Cloudflare R2 access: GraphQL analytics returns bucket usage metrics and the configured R2 S3 key can list objects. The separate REST bucket/account-metrics endpoints returned 403, so the page uses the working analytics and S3 paths.
- [ ] Verify an actual video upload and browser access from the signed-in admin screen; not yet exercised.