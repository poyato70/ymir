import type { AlertSeverity, SceneObject, SimulationEvent } from "@ymir/domain";

export interface AlertEngineConfig {
  readonly closeApproachAu: number;
  readonly unusualVelocityKps: number;
}

const DEFAULT_CONFIG: AlertEngineConfig = {
  closeApproachAu: 0.05,
  unusualVelocityKps: 40
};

const severityForRisk = (riskLevel: SceneObject["riskLevel"]): AlertSeverity => {
  if (riskLevel === "high") {
    return "critical";
  }

  if (riskLevel === "medium") {
    return "warning";
  }

  return "watch";
};

export const detectSceneEvents = (
  objects: readonly SceneObject[],
  config: AlertEngineConfig = DEFAULT_CONFIG
): readonly SimulationEvent[] =>
  objects.flatMap((object) => {
    const events: SimulationEvent[] = [];
    const distanceAu = object.neo.distanceAu ?? object.neo.closeApproach?.distanceAu ?? null;
    const velocityKps = object.neo.velocityKmPerSecond ?? null;

    if (distanceAu !== null && distanceAu <= config.closeApproachAu) {
      events.push({
        id: `event-close-${object.id}`,
        type: "close_approach",
        severity: "watch",
        objectId: object.id,
        title: `${object.label} close approach`,
        description: `${object.label} is within ${config.closeApproachAu} AU.`,
        time: object.neo.closeApproach?.date ?? new Date(0).toISOString(),
        metric: distanceAu
      });
    }

    if (object.riskLevel === "medium" || object.riskLevel === "high") {
      events.push({
        id: `event-risk-${object.id}`,
        type: "high_risk",
        severity: severityForRisk(object.riskLevel),
        objectId: object.id,
        title: `${object.label} risk watch`,
        description: `${object.label} has ${object.riskLevel} risk classification.`,
        time: object.neo.closeApproach?.date ?? new Date(0).toISOString(),
        metric: object.neo.risk.impactProbability
      });
    }

    if (velocityKps !== null && velocityKps >= config.unusualVelocityKps) {
      events.push({
        id: `event-velocity-${object.id}`,
        type: "unusual_trajectory",
        severity: "info",
        objectId: object.id,
        title: `${object.label} high relative velocity`,
        description: `${object.label} is moving faster than ${config.unusualVelocityKps} km/s.`,
        time: object.neo.closeApproach?.date ?? new Date(0).toISOString(),
        metric: velocityKps
      });
    }

    return events;
  });
