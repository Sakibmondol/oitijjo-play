# Roadmap

- [x] Check the reported TypeScript error against current source; `src/lib/utils.ts` has six lines, so the cited line 8 error is not present here.
- [ ] Add an admin Cloudflare R2 movie-storage option with usage reporting against a display-only 20 GB reference; do not enforce it as an upload cap.
- [ ] Configure authenticated R2 metrics and direct uploads. Cloudflare is linked, but its account list is empty; an account ID, R2 bucket, R2 S3 credentials, and a token with Workers R2 Storage Read are still required.