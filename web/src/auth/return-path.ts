const BASE = "http://right-night.invalid";

// Only same-site paths, so a crafted ?next= can't send people elsewhere after sign-in.
// Parsing (not prefix checks) catches what URL parsers rewrite, like `/\t/evil` → `//evil`.
export function safeReturnPath(next: unknown, fallback = "/"): string {
  if (typeof next !== "string" || !next.startsWith("/")) return fallback;
  const url = new URL(next, BASE);
  if (url.origin !== BASE) return fallback;
  return `${url.pathname}${url.search}${url.hash}`;
}
