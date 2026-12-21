import { headers } from "next/headers";
import { getAuth } from "@/auth";
import { createThrottle } from "./throttle";

// Server-side auth.api calls skip Better Auth's own rate limiter, so sends are limited here:
// per address against email bombing, per client IP against spraying many addresses.
const perEmail = createThrottle({ limit: 3, windowMs: 15 * 60_000 });
const perIp = createThrottle({ limit: 20, windowMs: 15 * 60_000 });

function clientIp(requestHeaders: Headers) {
  const forwarded = requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || requestHeaders.get("x-real-ip") || "unknown";
}

export type SendMagicLinkResult = { ok: true } | { ok: false; error: "throttled" };

// Emails a magic link; `callbackURL` is where the link lands once it signs the person in.
// Not a server action: callers validate the form and choose the URLs.
export async function sendMagicLink(
  input: { name: string; email: string },
  callbackURL: string,
  errorCallbackURL: string,
): Promise<SendMagicLinkResult> {
  const requestHeaders = await headers();
  if (!perEmail.take(input.email) || !perIp.take(clientIp(requestHeaders))) {
    return { ok: false, error: "throttled" };
  }
  await getAuth().api.signInMagicLink({
    body: { ...input, callbackURL, newUserCallbackURL: callbackURL, errorCallbackURL },
    headers: requestHeaders,
  });
  return { ok: true };
}
