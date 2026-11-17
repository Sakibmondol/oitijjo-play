# Roadmap

- [x] Check the reported TypeScript error against current source; `src/lib/utils.ts` has six lines, so the cited line 8 error is not present here.
- [ ] Add an admin Cloudflare R2 movie-storage option with usage and free-space reporting; the requested 20 GB is display-only, not an upload cap. Blocked: the Cloudflare connection request was declined.
- [ ] Establish Cloudflare access and the R2 object-upload credentials required for runtime uploads. Blocked until the Cloudflare connection is approved.