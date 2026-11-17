# Roadmap

- [x] Check the reported TypeScript error against current source; `src/lib/utils.ts` has six lines, so the cited line 8 error is not present here.
- [ ] Add an admin Cloudflare R2 movie-storage option with usage reporting against a display-only 20 GB reference; do not enforce it as an upload cap.
- [ ] Configure authenticated R2 metrics and direct uploads. Cloudflare is linked and R2 settings were collected securely, but account inventory returned empty; verify the account ID/bucket and required token permissions before enabling live data or uploads.