// Sliding-window limit on attempts per key, kept in memory. Right Night runs as one server
// process (ADR 0007), so one process's memory sees every attempt.
export function createThrottle({ limit, windowMs }: { limit: number; windowMs: number }) {
  const attempts = new Map<string, number[]>();

  return {
    // Records an attempt and says whether it is allowed. Refused attempts are not recorded.
    take(key: string, now = Date.now()): boolean {
      const recent = (attempts.get(key) ?? []).filter((at) => now - at < windowMs);
      if (recent.length >= limit) {
        attempts.set(key, recent);
        return false;
      }
      recent.push(now);
      attempts.set(key, recent);
      if (attempts.size > 10_000) {
        for (const [k, times] of attempts) {
          if (times.every((at) => now - at >= windowMs)) attempts.delete(k);
        }
      }
      return true;
    },
  };
}
