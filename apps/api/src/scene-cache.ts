import { createHash } from "node:crypto";

import type { SceneState } from "@ymir/domain";
import { sceneResponseSchema } from "@ymir/domain";
import type { YmirDbClient } from "@ymir/db";

export const SCENE_SNAPSHOT_VERSION = 1;

export interface SceneCacheIdentity {
  readonly endDate: string | undefined;
  readonly startDate: string;
  readonly state: SceneState;
}

const stableJson = (value: unknown): string => {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }

  if (Array.isArray(value)) {
    return `[${value.map((item) => stableJson(item)).join(",")}]`;
  }

  const record = value as Readonly<Record<string, unknown>>;

  return `{${Object.keys(record)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${stableJson(record[key])}`)
    .join(",")}}`;
};

export const createSceneStateHash = (identity: SceneCacheIdentity): string =>
  createHash("sha256").update(stableJson(identity)).digest("hex");

export const createSceneCacheKey = (identity: SceneCacheIdentity): string =>
  `scene:v${SCENE_SNAPSHOT_VERSION}:${createSceneStateHash(identity)}`;

export const readSceneSnapshot = async (db: YmirDbClient, stateHash: string) => {
  const snapshot = await db.sceneSnapshot.findUnique({
    where: {
      snapshotVersion_stateHash: {
        snapshotVersion: SCENE_SNAPSHOT_VERSION,
        stateHash
      }
    }
  });

  if (snapshot === null) {
    return null;
  }

  if (snapshot.validUntil !== null && snapshot.validUntil.getTime() < Date.now()) {
    return null;
  }

  return sceneResponseSchema.parse(snapshot.payload);
};

export const writeSceneSnapshot = async (
  db: YmirDbClient,
  stateHash: string,
  scene: unknown,
  ttlSeconds: number
): Promise<void> => {
  const response = sceneResponseSchema.parse(scene);
  const validUntil = new Date(Date.now() + ttlSeconds * 1_000);

  await db.sceneSnapshot.upsert({
    create: {
      snapshotVersion: SCENE_SNAPSHOT_VERSION,
      stateHash,
      validUntil,
      objectCount: response.objects.length,
      payload: response
    },
    update: {
      generatedAt: new Date(),
      validUntil,
      objectCount: response.objects.length,
      payload: response
    },
    where: {
      snapshotVersion_stateHash: {
        snapshotVersion: SCENE_SNAPSHOT_VERSION,
        stateHash
      }
    }
  });
};
