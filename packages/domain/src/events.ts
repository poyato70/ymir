export type SimulationEventType =
  | "close_approach"
  | "high_risk"
  | "unusual_trajectory"
  | "historical_marker";

export type AlertSeverity = "info" | "watch" | "warning" | "critical";

export interface SimulationEvent {
  readonly id: string;
  readonly type: SimulationEventType;
  readonly severity: AlertSeverity;
  readonly objectId: string | null;
  readonly title: string;
  readonly description: string;
  readonly time: string;
  readonly metric: number | null;
}

export const createSimulationEvent = (event: SimulationEvent): SimulationEvent => event;
