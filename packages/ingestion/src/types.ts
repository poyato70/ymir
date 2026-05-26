import type { NasaSource, RiskLevel } from "@ymir/domain";

export interface PersistedNeoInput {
  readonly internalId: string;
  readonly name: string;
  readonly designation: string | null;
  readonly nasaNeoId: string | null;
  readonly diameterMinKm: number | null;
  readonly diameterMaxKm: number | null;
  readonly currentDistanceAu: number | null;
  readonly currentVelocityKps: number | null;
  readonly lastObservedAt: Date | null;
}

export interface PersistedApproachInput {
  readonly internalId: string;
  readonly source: Extract<NasaSource, "neows" | "cad">;
  readonly approachDate: Date | null;
  readonly approachDateText: string;
  readonly distanceAu: number | null;
  readonly distanceMinAu: number | null;
  readonly distanceMaxAu: number | null;
  readonly relativeVelocityKmPerSecond: number | null;
}

export interface PersistedRiskInput {
  readonly internalId: string;
  readonly source: Extract<NasaSource, "neows" | "sentry">;
  readonly level: RiskLevel;
  readonly impactProbability: number | null;
  readonly palermoScale: number | null;
  readonly torinoScale: number | null;
  readonly impactRange: string | null;
}

export interface PersistedOrbitalElementInput {
  readonly internalId: string;
  readonly source: Extract<NasaSource, "sbdb">;
  readonly epoch: string;
  readonly epochJulianDay: number | null;
  readonly semiMajorAxisAu: number;
  readonly eccentricity: number;
  readonly inclinationDeg: number;
  readonly longitudeAscendingNodeDeg: number;
  readonly argumentOfPeriapsisDeg: number;
  readonly meanAnomalyDeg: number;
  readonly orbitalPeriodDays: number | null;
  readonly meanMotionDegPerDay: number | null;
  readonly perihelionDistanceAu: number | null;
  readonly aphelionDistanceAu: number | null;
}

export interface RawPayloadInput {
  readonly internalId: string | null;
  readonly source: NasaSource;
  readonly sourceKey: string;
  readonly payload: unknown;
}

export interface IngestionRunRecord {
  readonly id: string;
}

export interface IngestionPersistence {
  readonly startRun: (source: NasaSource) => Promise<IngestionRunRecord>;
  readonly completeRun: (runId: string, errorMessage?: string) => Promise<void>;
  readonly upsertNeo: (input: PersistedNeoInput) => Promise<void>;
  readonly upsertApproach: (input: PersistedApproachInput) => Promise<void>;
  readonly upsertRisk: (input: PersistedRiskInput) => Promise<void>;
  readonly upsertOrbitalElements: (input: PersistedOrbitalElementInput) => Promise<void>;
  readonly storeRawPayload: (input: RawPayloadInput) => Promise<void>;
}

export interface IngestionJobResult {
  readonly source: NasaSource;
  readonly processed: number;
}
