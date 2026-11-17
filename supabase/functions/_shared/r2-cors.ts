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
  return rules.some((rule) => rule.allowed?.origins?.includes(origin) && rule.allowed.methods?.includes("PUT"));
}

export function appendR2UploadOrigin(rules: R2CorsRule[], origin: string): R2CorsRule[] {
  if (allowsR2Upload(rules, origin)) return rules;
  return [
    ...rules,
    {
      allowed: { origins: [origin], methods: ["PUT", "GET", "HEAD"], headers: ["*"] },
      exposeHeaders: ["ETag"],
      maxAgeSeconds: 3600,
    },
  ];
}