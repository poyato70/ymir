import type { IngestionJobResult } from "./types.js";

export interface ScheduledJob {
  readonly name: string;
  readonly intervalMs: number;
  readonly run: () => Promise<IngestionJobResult>;
}

export interface SchedulerHandle {
  readonly start: () => void;
  readonly stop: () => void;
}

export const createIngestionScheduler = (jobs: readonly ScheduledJob[]): SchedulerHandle => {
  const timers: NodeJS.Timeout[] = [];

  return {
    start: () => {
      for (const job of jobs) {
        const execute = (): void => {
          void job.run().catch((error: unknown) => {
            console.error(
              JSON.stringify({
                level: "error",
                message: "Ingestion job failed",
                job: job.name,
                error: error instanceof Error ? error.message : "unknown"
              })
            );
          });
        };

        execute();
        timers.push(setInterval(execute, job.intervalMs));
      }
    },
    stop: () => {
      for (const timer of timers) {
        clearInterval(timer);
      }

      timers.length = 0;
    }
  };
};
