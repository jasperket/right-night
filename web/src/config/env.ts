import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z
    .string({ error: "DATABASE_URL is required" })
    .regex(/^postgres(ql)?:\/\//, "DATABASE_URL must be a postgres:// URL"),
  // Shared HMAC secret for app ⇄ n8n calls (ADR 0002).
  N8N_SIGNING_SECRET: z
    .string({ error: "N8N_SIGNING_SECRET is required" })
    .min(32, "N8N_SIGNING_SECRET must be at least 32 characters"),
  // Base URL of n8n production webhooks, e.g. http://localhost:5678/webhook
  N8N_WEBHOOK_BASE_URL: z.url({ error: "N8N_WEBHOOK_BASE_URL must be a URL" }),
  // Where n8n reaches the app for callbacks.
  APP_BASE_URL: z.url({ error: "APP_BASE_URL must be a URL" }),
  // Signs Better Auth's session cookies and tokens (ADR 0003).
  BETTER_AUTH_SECRET: z
    .string({ error: "BETTER_AUTH_SECRET is required" })
    .min(32, "BETTER_AUTH_SECRET must be at least 32 characters"),
  // Where people's browsers reach the app; magic links point here.
  BETTER_AUTH_URL: z.url({ error: "BETTER_AUTH_URL must be a URL" }),
  // Outgoing email (magic links): Mailpit in dev, Amazon SES's SMTP endpoint in prod.
  SMTP_HOST: z.string({ error: "SMTP_HOST is required" }).min(1, "SMTP_HOST is required"),
  SMTP_PORT: z.coerce
    .number({ error: "SMTP_PORT must be a port number" })
    .int()
    .positive("SMTP_PORT must be a port number"),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  EMAIL_FROM: z.string({ error: "EMAIL_FROM is required" }).min(1, "EMAIL_FROM is required"),
});

export type Env = z.infer<typeof envSchema>;

export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment: ${issues}`);
  }
  return result.data;
}

let cached: Env | undefined;

// The server's environment, validated once. instrumentation.ts calls this at startup so a
// misconfigured server fails to boot instead of failing individual requests.
export function getEnv(): Env {
  cached ??= parseEnv(process.env);
  return cached;
}
