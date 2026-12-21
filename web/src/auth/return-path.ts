// Only same-site paths, so a crafted ?next= can't send people elsewhere after sign-in.
export function safeReturnPath(next: unknown, fallback = "/"): string {
  if (typeof next !== "string" || !next.startsWith("/")) return fallback;
  if (next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}
