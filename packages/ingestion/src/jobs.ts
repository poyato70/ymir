import type {
  CadClient,
  NeowsClient,
  NeowsFeedParams,
  SentryClient
} from "@ymir/nasa-clients";

import {
  createInternalId,
  mapCadApproachToApproachInput,
  mapCadApproachToNeoInput,
  mapNeowsObjectToApproachInput,
  mapNeowsObjectToNeoInput,
  mapSentryObjectToNeoInput,
  mapSentryObjectToRiskInput
} from "./mapping.js";
import type { IngestionJobResult, IngestionPersistence } from "./types.js";

export interface NeowsIngestionJobOptions {
  readonly client: NeowsClient;
  readonly persistence: IngestionPersistence;
  readonly params: NeowsFeedParams;
}

export interface CadIngestionJobOptions {
  readonly client: CadClient;
  readonly persistence: IngestionPersistence;
  readonly dateMin?: string;
  readonly dateMax?: string;
}

export interface SentryIngestionJobOptions {
  readonly client: SentryClient;
  readonly persistence: IngestionPersistence;
}

const withIngestionRun = async (
  persistence: IngestionPersistence,
  source: IngestionJobResult["source"],
  run: () => Promise<IngestionJobResult>
): Promise<IngestionJobResult> => {
  const runRecord = await persistence.startRun(source);

  try {
    const result = await run();
    await persistence.completeRun(runRecord.id);

    return result;
  } catch (error) {
    await persistence.completeRun(
      runRecord.id,
      error instanceof Error ? error.message : "Unknown ingestion error"
    );
    throw error;
  }
};

export const ingestNeows = async (
  options: NeowsIngestionJobOptions
): Promise<IngestionJobResult> =>
  withIngestionRun(options.persistence, "neows", async () => {
    const feed = await options.client.feed(options.params);
    const objects = Object.values(feed.near_earth_objects).flat();

    for (const object of objects) {
      const neoInput = mapNeowsObjectToNeoInput(object);
      await options.persistence.upsertNeo(neoInput);
      await options.persistence.storeRawPayload({
        internalId: neoInput.internalId,
        source: "neows",
        sourceKey: object.id,
        payload: object
      });

      const approachInput = mapNeowsObjectToApproachInput(object);

      if (approachInput !== null) {
        await options.persistence.upsertApproach(approachInput);
      }
    }

    return {
      source: "neows",
      processed: objects.length
    };
  });

export const ingestCad = async (options: CadIngestionJobOptions): Promise<IngestionJobResult> =>
  withIngestionRun(options.persistence, "cad", async () => {
    const response = await options.client.closeApproaches({
      body: "Earth",
      limit: 200,
      ...(options.dateMin === undefined ? {} : { dateMin: options.dateMin }),
      ...(options.dateMax === undefined ? {} : { dateMax: options.dateMax })
    });

    for (const approach of response.approaches) {
      const neoInput = mapCadApproachToNeoInput(approach);
      await options.persistence.upsertNeo(neoInput);
      await options.persistence.upsertApproach(mapCadApproachToApproachInput(approach));
      await options.persistence.storeRawPayload({
        internalId: neoInput.internalId,
        source: "cad",
        sourceKey: `${approach.designation}:${approach.closeApproachDate}`,
        payload: approach
      });
    }

    return {
      source: "cad",
      processed: response.approaches.length
    };
  });

export const ingestSentry = async (
  options: SentryIngestionJobOptions
): Promise<IngestionJobResult> =>
  withIngestionRun(options.persistence, "sentry", async () => {
    const response = await options.client.summary();

    for (const object of response.objects) {
      const neoInput = mapSentryObjectToNeoInput(object);
      await options.persistence.upsertNeo(neoInput);
      await options.persistence.upsertRisk(mapSentryObjectToRiskInput(object));
      await options.persistence.storeRawPayload({
        internalId: neoInput.internalId,
        source: "sentry",
        sourceKey: object.sentryId ?? createInternalId("sentry", object.designation),
        payload: object
      });
    }

    return {
      source: "sentry",
      processed: response.objects.length
    };
  });
