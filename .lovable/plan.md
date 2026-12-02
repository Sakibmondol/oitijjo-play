# R2 Series Uploads and Homepage Visibility

## What will change
- Add a direct R2 video upload action to each series episode in the admin add/edit screens, using the existing storage connection and upload flow.
- After upload completes, link the uploaded R2 catalog item to that episode so it can play through the existing protected playback flow.
- Keep the new Web Series section beside Movies on the home page and make uploaded R2 movies visible there according to the user's audience choice.
- Preserve existing episode data and external links; do not expose raw R2 object paths or permanent video URLs.

## Technical details
- Reuse authenticated admin upload/session handling, selected-storage CORS checks, and server-side catalog linking; credentials remain server-side.
- Keep episode playback gated by existing login, premium, and subscription checks, returning only short-lived signed URLs.
- Use the safe customer catalog projection for home listings; the user is choosing whether names/posters are visible to everyone or only signed-in viewers.
- Add focused coverage for the upload-to-episode link and validate the admin and customer flows. A real upload check will require an admin session and a video file.
- Record the upload/link architecture rule in `AGENTS.md`.