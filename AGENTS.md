# Project architecture rules

- Keep Lovable AI prompts, gateway requests, and API credentials inside authenticated Edge Functions; validate admin roles server-side so clients cannot forge authorization.
- Route Cloudflare R2 app access through authenticated Edge Functions using the linked connector, keeping provider credentials server-side and validating admin roles there.
- Manage R2 bucket CORS through Cloudflare's R2 bucket API, merging existing rules before updates because S3-key CORS access may be denied and replacement can erase rules.
- Manage R2 bucket CORS through Cloudflare's R2 bucket API, merging existing rules before updates because S3-key CORS access may be denied and replacement can erase rules.