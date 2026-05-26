export interface MetricsSnapshot {
  readonly counters: Readonly<Record<string, number>>;
}

export interface MetricsRegistry {
  readonly increment: (name: string, value?: number) => void;
  readonly snapshot: () => MetricsSnapshot;
  readonly toPrometheus: () => string;
}

const normalizeMetricName = (name: string): string =>
  name.toLowerCase().replace(/[^a-z0-9_:]/g, "_");

export const createMetricsRegistry = (): MetricsRegistry => {
  const counters = new Map<string, number>();

  return {
    increment: (name, value = 1) => {
      const normalizedName = normalizeMetricName(name);
      counters.set(normalizedName, (counters.get(normalizedName) ?? 0) + value);
    },
    snapshot: () => ({
      counters: Object.fromEntries(counters.entries())
    }),
    toPrometheus: () =>
      [...counters.entries()]
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([name, value]) => `# TYPE ${name} counter\n${name} ${value}`)
        .join("\n")
  };
};

export interface HealthCheck {
  readonly name: string;
  readonly check: () => Promise<boolean>;
}

export interface HealthReport {
  readonly ok: boolean;
  readonly checks: Readonly<Record<string, boolean>>;
}

export const runHealthChecks = async (checks: readonly HealthCheck[]): Promise<HealthReport> => {
  const entries = await Promise.all(
    checks.map(async (check) => {
      try {
        return [check.name, await check.check()] as const;
      } catch {
        return [check.name, false] as const;
      }
    })
  );
  const checkResults = Object.fromEntries(entries);

  return {
    ok: Object.values(checkResults).every(Boolean),
    checks: checkResults
  };
};
