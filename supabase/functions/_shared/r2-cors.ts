export type R2CorsRule = {
  id?: string;
  allowed?: {
    origins?: string[];
    methods?: string[];
    headers?: string[];
  };
  exposeHeaders?: string[];
  maxAgeSeconds?: number;
};

export function allowsR2Upload(rules: R2CorsRule[], origin: string): boolean {
  return rules.some((rule) => {
    const allowed = rule.allowed;
    const methods = allowed?.methods ?? [];
    const headers = allowed?.headers ?? [];
    const exposed = rule.exposeHeaders ?? [];
    return allowed?.origins?.includes(origin)
      && methods.includes("PUT")
      && methods.includes("GET")
      && methods.includes("HEAD")
      && (headers.includes("*") || headers.some((header) => header.toLowerCase() === "content-type"))
      && exposed.some((header) => header.toLowerCase() === "etag");
  });
}

export function appendR2UploadOrigin(rules: R2CorsRule[], origin: string): R2CorsRule[] {
  if (allowsR2Upload(rules, origin)) return rules;
  let foundExactOrigin = false;
  const preserved = rules.flatMap((rule) => {
    const origins = rule.allowed?.origins ?? [];
    if (!origins.includes(origin)) return [rule];
    if (origins.length === 1) {
      foundExactOrigin = true;
      const methods = rule.allowed?.methods ?? [];
      const headers = rule.allowed?.headers ?? [];
      const exposeHeaders = rule.exposeHeaders ?? [];
      return [{
        ...rule,
        allowed: {
          ...rule.allowed,
          methods: [...new Set([...methods, "PUT", "GET", "HEAD"])],
          headers: headers.includes("*") ? headers : [...new Set([...headers, "Content-Type"])],
        },
        exposeHeaders: [...new Set([...exposeHeaders, "ETag"])],
        maxAgeSeconds: rule.maxAgeSeconds ?? 3600,
      }];
    }
    return [{
      ...rule,
      allowed: { ...rule.allowed, origins: origins.filter((allowedOrigin) => allowedOrigin !== origin) },
    }];
  });
  if (foundExactOrigin) return preserved;
  return [
    ...preserved,
    {
      allowed: { origins: [origin], methods: ["PUT", "GET", "HEAD"], headers: ["*"] },
      exposeHeaders: ["ETag"],
      maxAgeSeconds: 3600,
    },
  ];
}
/** Cloudflare answers a CORS read with 404 / code 10059 when the bucket simply has no CORS policy yet. */
export function isMissingR2CorsConfig(status: number, errors?: Array<{ code?: number; message?: string }> | null): boolean {
  if (status !== 404) return false;
  return (errors ?? []).some((error) => error.code === 10059 || /cors configuration does not exist/i.test(error.message ?? ""));
}
