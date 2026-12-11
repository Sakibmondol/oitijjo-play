/**
 * AES-GCM encryption for Lovable API keys, same pattern as _shared/b2.ts:
 * SHA-256 derived key from an env secret, random 12-byte IV, `v1:iv:data`
 * base64 payload. Runs only inside Edge Functions; keys never reach browsers.
 */
export class LovableCredentialsError extends Error {
  constructor(message: string, public status = 503) {
    super(message);
  }
}

const b64 = (value: Uint8Array) => btoa(String.fromCharCode(...value));
const unb64 = (value: string) => Uint8Array.from(atob(value), (c) => c.charCodeAt(0));

async function cryptKey() {
  const raw = Deno.env.get("TRANSFER_CREDENTIALS_ENCRYPTION_KEY");
  if (!raw) {
    throw new LovableCredentialsError("Lovable চাবির এনক্রিপশন প্রস্তুত নয় — TRANSFER_CREDENTIALS_ENCRYPTION_KEY সেট করুন।", 503);
  }
  return crypto.subtle.importKey(
    "raw",
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw)),
    "AES-GCM",
    false,
    ["encrypt", "decrypt"],
  );
}

export async function encryptLovableApiKey(apiKey: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const bytes = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await cryptKey(),
    new TextEncoder().encode(apiKey),
  );
  return `v1:${b64(iv)}:${b64(new Uint8Array(bytes))}`;
}

export async function decryptLovableApiKey(payload: string): Promise<string> {
  const [version, iv, data] = payload.split(":");
  if (version !== "v1" || !iv || !data) {
    throw new LovableCredentialsError("সংরক্ষিত Lovable চাবি পড়া যায়নি।", 503);
  }
  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: unb64(iv) },
    await cryptKey(),
    unb64(data),
  );
  return new TextDecoder().decode(decrypted);
}
