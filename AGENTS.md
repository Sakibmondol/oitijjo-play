# Project architecture rules

- Keep Lovable AI prompts, gateway requests, and API credentials inside authenticated Edge Functions; validate admin roles server-side so clients cannot forge authorization.