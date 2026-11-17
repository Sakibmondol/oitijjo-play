# Admin Cloudflare R2 Storage

## What will be built
- Add a dedicated R2 storage page to the admin panel with bucket usage, object count, and recent movie files.
- Show used storage and remaining space against the requested 20 GB reference only; never block uploads at that value.
- Let admins upload movie files directly to R2 and create temporary links for opening files externally.
- Keep R2 credentials and Cloudflare requests in an authenticated Lovable Cloud function that checks the admin role; the browser receives only short-lived upload/download links.
- Surface Cloudflare permission and account errors clearly; avoid deleting or changing existing buckets.

## Technical details
- Use the linked Cloudflare connector for account metrics and bucket/object inventory, and the saved R2 S3 credentials for short-lived signed object URLs and direct browser uploads.
- Read only existing R2 resources; upload only after an admin chooses a file. The page does not create, overwrite, delete, or configure buckets automatically.
- Treat 20 GB as a display reference, not a plan allowance or upload restriction.
