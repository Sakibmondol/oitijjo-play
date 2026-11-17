# Roadmap

- [x] Check the reported TypeScript error against current source; `src/lib/utils.ts` has six lines, so the cited line 8 error is not present here.
- [x] Add the admin Cloudflare R2 movie-storage page, account-level usage display, video listing, and upload flow with the 20 GB display-only reference.
- [ ] Restore live Cloudflare access: the connected token returns 403 Authentication error for R2 metrics/buckets. Reconnect with Workers R2 Storage Read and Write/Edit permissions; then verify the existing account and bucket. The account listing was empty.
- [ ] Verify actual video uploads from the signed-in admin screen after R2 read/write access is corrected.