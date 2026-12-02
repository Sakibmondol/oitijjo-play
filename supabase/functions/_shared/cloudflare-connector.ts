const CLOUDFLARE_API_KEY_ENV = "CLOUDFLARE_API_KEY";
const MAX_CLOUDFLARE_CONNECTION_SLOTS = 100;

export function getCloudflareApiKeyEnvName(slot: number): string | null {
  if (!Number.isSafeInteger(slot) || slot < 0 || slot >= MAX_CLOUDFLARE_CONNECTION_SLOTS) return null;
  return slot === 0 ? CLOUDFLARE_API_KEY_ENV : `${CLOUDFLARE_API_KEY_ENV}_${slot}`;
}

export function listCloudflareConnectionSlots(readEnv: (name: string) => string | undefined): number[] {
  const slots: number[] = [];
  for (let slot = 0; slot < MAX_CLOUDFLARE_CONNECTION_SLOTS; slot += 1) {
    const envName = getCloudflareApiKeyEnvName(slot);
    if (envName && readEnv(envName)) slots.push(slot);
  }
  return slots;
}

export function readCloudflareApiKey(
  slot: number,
  readEnv: (name: string) => string | undefined,
): string | null {
  const envName = getCloudflareApiKeyEnvName(slot);
  return envName ? readEnv(envName) ?? null : null;
}